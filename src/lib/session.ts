import { SignJWT, jwtVerify, type JWTPayload } from "jose";

export const SESSION_COOKIE = "mf_session";
export const STATE_COOKIE = "mf_oauth_state";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

export interface SessionPayload extends JWTPayload {
  sub: string;
  email: string;
  name: string;
}

function secret(): Uint8Array {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) {
    throw new Error("AUTH_SECRET must be set to at least 32 characters.");
  }
  return new TextEncoder().encode(value);
}

export async function signSession(
  payload: Omit<SessionPayload, keyof JWTPayload>,
): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .setIssuer("musicflow")
    .setAudience("musicflow-app")
    .sign(secret());
}

export async function verifySession(
  token: string | undefined,
): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify<SessionPayload>(token, secret(), {
      issuer: "musicflow",
      audience: "musicflow-app",
    });
    if (!payload.sub || !payload.email) return null;
    return payload;
  } catch {
    return null;
  }
}

export interface OAuthStatePayload extends JWTPayload {
  userId: string;
  platform: string;
  nonce: string;
  codeVerifier?: string;
  returnTo?: string;
}

export async function signOAuthState(
  payload: Omit<OAuthStatePayload, keyof JWTPayload>,
): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("15m")
    .setIssuer("musicflow")
    .setAudience("musicflow-oauth")
    .sign(secret());
}

export async function verifyOAuthState(
  token: string | undefined,
): Promise<OAuthStatePayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify<OAuthStatePayload>(token, secret(), {
      issuer: "musicflow",
      audience: "musicflow-oauth",
    });
    if (!payload.userId || !payload.platform || !payload.nonce) return null;
    return payload;
  } catch {
    return null;
  }
}

/** Cookies are only marked Secure when the app is served over HTTPS. */
export function isSecureDeployment(): boolean {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://");
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: isSecureDeployment(),
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_TTL_SECONDS,
};

