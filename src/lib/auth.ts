import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import {
  SESSION_COOKIE,
  sessionCookieOptions,
  signSession,
  verifySession,
} from "@/lib/session";

export interface SafeUser {
  id: string;
  email: string;
  name: string;
  plan: "FREE" | "PRO";
  planRenewsAt: Date | null;
  createdAt: Date;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function setSessionCookie(user: {
  id: string;
  email: string;
  name: string;
}) {
  const token = await signSession({
    sub: user.id,
    email: user.email,
    name: user.name,
  });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, sessionCookieOptions);
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", { ...sessionCookieOptions, maxAge: 0 });
}

export async function getCurrentUser(): Promise<SafeUser | null> {
  const store = await cookies();
  const session = await verifySession(store.get(SESSION_COOKIE)?.value);
  if (!session) return null;

  const user = await db.user.findUnique({
    where: { id: session.sub },
    select: {
      id: true,
      email: true,
      name: true,
      plan: true,
      planRenewsAt: true,
      createdAt: true,
    },
  });
  if (!user) return null;
  return { ...user, plan: user.plan === "PRO" ? "PRO" : "FREE" };
}
