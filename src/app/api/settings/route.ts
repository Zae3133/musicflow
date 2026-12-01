import { NextResponse } from "next/server";
import { clearSessionCookie, getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ApiError, jsonError, readJson } from "@/lib/http";
import { settingsSchema } from "@/lib/validation";

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) throw new ApiError(401, "Authentification requise.");
    const { name } = settingsSchema.parse(await readJson(request));
    const updated = await db.user.update({
      where: { id: user.id },
      data: { name },
      select: { id: true, email: true, name: true, plan: true },
    });
    return NextResponse.json({ user: updated });
  } catch (error) {
    return jsonError(error);
  }
}

/** RGPD: permanent account deletion, cascading all personal data. */
export async function DELETE() {
  try {
    const user = await getCurrentUser();
    if (!user) throw new ApiError(401, "Authentification requise.");
    await db.user.delete({ where: { id: user.id } });
    await clearSessionCookie();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
