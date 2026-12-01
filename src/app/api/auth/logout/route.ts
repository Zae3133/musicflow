import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";
import { jsonError } from "@/lib/http";

export async function POST() {
  try {
    await clearSessionCookie();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
