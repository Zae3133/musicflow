import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser, hashPassword, verifyPassword } from "@/lib/auth";
import { ApiError, jsonError, readJson } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { passwordChangeSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) throw new ApiError(401, "Authentification requise.");

    const limit = rateLimit(`password:${user.id}`, 5, 10 * 60_000);
    if (!limit.ok) throw new ApiError(429, "Trop de tentatives, réessayez plus tard.");

    const { currentPassword, newPassword } = passwordChangeSchema.parse(
      await readJson(request),
    );

    const record = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    if (!(await verifyPassword(currentPassword, record.passwordHash))) {
      throw new ApiError(400, "Mot de passe actuel incorrect.");
    }

    await db.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(newPassword) },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
