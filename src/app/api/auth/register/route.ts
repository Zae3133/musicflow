import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { jsonError, readJson, getClientIp, ApiError } from "@/lib/http";
import { rateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { registerSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = rateLimit(`register:${ip}`, 5, 10 * 60_000);
    if (!limit.ok) {
      throw new ApiError(
        429,
        "Trop de tentatives d'inscription. Réessayez plus tard.",
      );
    }

    const body = await readJson(request);
    const { name, email, password } = registerSchema.parse(body);

    const existing = await db.user.findUnique({ where: { email } });
    if (existing) {
      throw new ApiError(
        409,
        "Un compte existe déjà avec cette adresse e-mail.",
        "EMAIL_TAKEN",
      );
    }

    const user = await db.user.create({
      data: { name, email, passwordHash: await hashPassword(password) },
      select: { id: true, email: true, name: true, plan: true },
    });

    await setSessionCookie(user);
    return NextResponse.json(
      { user },
      { status: 201, headers: rateLimitHeaders(limit) },
    );
  } catch (error) {
    return jsonError(error);
  }
}
