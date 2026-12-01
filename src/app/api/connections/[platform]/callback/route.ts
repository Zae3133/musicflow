import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getConnector } from "@/lib/connectors/registry";
import { upsertConnection } from "@/lib/connections";
import { db } from "@/lib/db";
import { getPlatform } from "@/lib/platforms";
import {
  STATE_COOKIE,
  verifyOAuthState,
} from "@/lib/session";
import { getAppUrl } from "@/lib/utils";

function redirectTo(path: string) {
  return NextResponse.redirect(new URL(path, getAppUrl()));
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ platform: string }> },
) {
  const { platform } = await params;
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const providerError =
    url.searchParams.get("error_description") ?? url.searchParams.get("error");

  const store = await cookies();
  const cookieValue = store.get(STATE_COOKIE)?.value;
  store.set(STATE_COOKIE, "", { path: "/", maxAge: 0 });

  if (providerError) {
    return redirectTo(`/connections?error=${encodeURIComponent(providerError)}`);
  }

  const meta = getPlatform(platform);
  if (!meta) return redirectTo("/connections?error=Plateforme+inconnue");

  try {
    if (!code || !state) {
      return redirectTo(
        `/connections?error=${encodeURIComponent("Réponse OAuth incomplète.")}`,
      );
    }

    const statePayload = await verifyOAuthState(state);
    const cookiePayload = await verifyOAuthState(cookieValue);
    if (!statePayload || !cookiePayload) {
      return redirectTo(
        `/connections?error=${encodeURIComponent("État OAuth invalide ou expiré.")}`,
      );
    }
    if (
      statePayload.nonce !== cookiePayload.nonce ||
      statePayload.userId !== cookiePayload.userId ||
      statePayload.platform !== cookiePayload.platform ||
      statePayload.platform !== platform
    ) {
      return redirectTo(
        `/connections?error=${encodeURIComponent("Vérification CSRF échouée.")}`,
      );
    }

    const connector = getConnector(platform);
    const redirectUri = `${getAppUrl()}/api/connections/${platform}/callback`;
    const tokens = await connector.exchangeCode(
      code,
      redirectUri,
      cookiePayload.codeVerifier,
    );
    const profile = await connector.getProfile(tokens);

    await upsertConnection(statePayload.userId, platform, tokens, profile);
    await db.libraryCache.deleteMany({
      where: { userId: statePayload.userId, platform },
    });

    return redirectTo(`/connections?connected=${encodeURIComponent(platform)}`);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Connexion impossible.";
    return redirectTo(`/connections?error=${encodeURIComponent(message)}`);
  }
}
