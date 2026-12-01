import { SignJWT, importPKCS8, type KeyLike } from "jose";
import { ConnectorError, type OAuthTokens } from "@/lib/connectors/types";

const API_BASE = "https://api.music.apple.com";
const TOKEN_TTL_SECONDS = 60 * 60 * 12;

export interface AppleMusicConfig {
  teamId: string;
  keyId: string;
  privateKey: string;
  storefront: string;
  configured: boolean;
}

export function appleMusicConfig(): AppleMusicConfig {
  const teamId = (process.env.APPLE_MUSIC_TEAM_ID ?? "").trim();
  const keyId = (process.env.APPLE_MUSIC_KEY_ID ?? "").trim();
  const privateKey = (process.env.APPLE_MUSIC_PRIVATE_KEY ?? "")
    .replace(/\\n/g, "\n")
    .trim();
  const storefront =
    (process.env.APPLE_MUSIC_STOREFRONT ?? "us").trim().toLowerCase() || "us";

  return {
    teamId,
    keyId,
    privateKey,
    storefront,
    configured: Boolean(teamId && keyId && privateKey),
  };
}

let tokenCache: { token: string; expiresAt: number } | null = null;
let keyPromise: Promise<KeyLike> | null = null;

export async function getAppleDeveloperToken(): Promise<string> {
  const config = appleMusicConfig();
  if (!config.configured) {
    throw new ConnectorError(
      "NOT_CONFIGURED",
      "Apple Music n'est pas configuré. Renseignez APPLE_MUSIC_TEAM_ID, APPLE_MUSIC_KEY_ID et la clé .p8.",
    );
  }
  if (tokenCache && tokenCache.expiresAt - 300_000 > Date.now()) {
    return tokenCache.token;
  }

  if (!keyPromise) {
    keyPromise = importPKCS8(config.privateKey, "ES256").catch((error) => {
      keyPromise = null;
      throw new ConnectorError(
        "NOT_CONFIGURED",
        `La clé privée Apple Music est invalide : ${
          error instanceof Error ? error.message : "format inattendu"
        }.`,
      );
    });
  }
  const key = await keyPromise;

  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + TOKEN_TTL_SECONDS;
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: config.keyId })
    .setIssuer(config.teamId)
    .setIssuedAt(now)
    .setExpirationTime(expiresAt)
    .sign(key);

  tokenCache = { token, expiresAt: expiresAt * 1000 };
  return token;
}

function upstreamMessage(body: string): string {
  try {
    const parsed = JSON.parse(body) as {
      errors?: { title?: string; detail?: string }[];
    };
    const first = parsed.errors?.[0];
    return first?.detail ?? first?.title ?? "";
  } catch {
    return "";
  }
}

export async function appleMusicRequest<T>(
  path: string,
  tokens: OAuthTokens | null,
  init: RequestInit = {},
): Promise<T> {
  const developerToken = await getAppleDeveloperToken();
  const url = path.startsWith("http")
    ? path
    : `${API_BASE}${path.startsWith("/v1") ? "" : "/v1"}${path}`;

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${developerToken}`);
  if (tokens?.accessToken) {
    headers.set("Music-User-Token", tokens.accessToken);
  }
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(url, { ...init, headers, cache: "no-store" });
  } catch (error) {
    throw new ConnectorError(
      "NETWORK_ERROR",
      `Impossible de joindre Apple Music : ${
        error instanceof Error ? error.message : "erreur réseau"
      }.`,
    );
  }

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    const detail = upstreamMessage(body);

    if (response.status === 401) {
      throw new ConnectorError(
        "AUTH_EXPIRED",
        "La session Apple Music a expiré. Reconnectez votre compte.",
      );
    }
    if (response.status === 403) {
      throw new ConnectorError(
        "AUTH_FORBIDDEN",
        "Apple Music refuse l'accès. Vérifiez votre abonnement Apple Music et réautorisez l'application.",
      );
    }
    if (response.status === 429) {
      throw new ConnectorError(
        "RATE_LIMITED",
        "Apple Music limite les requêtes. Réessayez dans un instant.",
      );
    }
    throw new ConnectorError(
      "UPSTREAM_ERROR",
      `Apple Music a répondu ${response.status}${
        detail ? ` : ${detail}` : "."
      }`,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  return text ? (JSON.parse(text) as T) : (undefined as T);
}

export function appleArtwork(
  artwork: { url?: string } | undefined,
): string | undefined {
  if (!artwork?.url) return undefined;
  return artwork.url.replace("{w}", "300").replace("{h}", "300");
}
