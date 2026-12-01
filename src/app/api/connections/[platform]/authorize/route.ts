import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { getConnector } from "@/lib/connectors/registry";
import { getPlatform } from "@/lib/platforms";
import { createPkcePair } from "@/lib/pkce";
import { STATE_COOKIE, signOAuthState, isSecureDeployment } from "@/lib/session";
import { getAppUrl } from "@/lib/utils";
import { jsonError } from "@/lib/http";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ platform: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.redirect(new URL("/login", getAppUrl()));
    }

    const { platform } = await params;
    const meta = getPlatform(platform);
    if (!meta) {
      return NextResponse.redirect(
        new URL("/connections?error=Plateforme+inconnue", getAppUrl()),
      );
    }

    const connector = getConnector(platform);
    if (!meta.capabilities.oauth) {
      return NextResponse.redirect(
        new URL(
          `/connections?error=${encodeURIComponent(meta.limitation ?? "Connexion OAuth indisponible pour cette plateforme.")}`,
          getAppUrl(),
        ),
      );
    }
    if (!connector.isConfigured()) {
      return NextResponse.redirect(
        new URL(
          `/connections?error=${encodeURIComponent(`${meta.name} n'est pas configurÃ© cÃ´tÃ© serveur. ${meta.setup}`)}`,
          getAppUrl(),
        ),
      );
    }

    const nonce = randomBytes(16).toString("hex");
    const state = await signOAuthState({
      userId: user.id,
      platform,
      nonce,
    });

    let codeChallenge: string | undefined;
    let codeVerifier: string | undefined;
    if (connector.requiresPkce) {
      const pair = createPkcePair();
      codeChallenge = pair.challenge;
      codeVerifier = pair.verifier;
    }

    const stateCookie = await signOAuthState({
      userId: user.id,
      platform,
      nonce,
      codeVerifier,
    });
    const store = await cookies();
    store.set(STATE_COOKIE, stateCookie, {
      httpOnly: true,
      secure: isSecureDeployment(),
      sameSite: "lax",
      path: "/",
      maxAge: 900,
    });

    const redirectUri = `${getAppUrl()}/api/connections/${platform}/callback`;
    const authorizeUrl = connector.getAuthorizeUrl({
      state,
      redirectUri,
      codeChallenge,
    });
    return NextResponse.redirect(authorizeUrl);
  } catch (error) {
    return jsonError(error);
  }
}

