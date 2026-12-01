import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { setSessionCookie, verifyPassword } from "@/lib/auth";
import { ApiError, getClientIp, jsonError, readJson } from "@/lib/http";
import { rateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = rateLimit(`login:${ip}`, 10, 10 * 60_000);
    if (!limit.ok) {
      throw new ApiError(429, "Trop de tentatives. Réessayez dans quelques minutes.");
    }

    const body = await readJson(request);
    const { email, password } = loginSchema.parse(body);

    const user = await db.user.findUnique({ where: { email } });
    // Constant-ish response to avoid account enumeration.
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      throw new ApiError(401, "E-mail ou mot de passe incorrect.");
    }

    await setSessionCookie(user);
    return NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          plan: user.plan,
        },
      },
      { headers: rateLimitHeaders(limit) },
    );
  } catch (error) {
    return jsonError(error);
  }
}
