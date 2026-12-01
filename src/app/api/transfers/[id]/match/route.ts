import { NextResponse, after } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ApiError, jsonError } from "@/lib/http";
import { matchTransfer } from "@/lib/transfers";

export const maxDuration = 60;

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) throw new ApiError(401, "Authentification requise.");

    const { id } = await params;
    const transfer = await db.transfer.findUnique({ where: { id } });
    if (!transfer || transfer.userId !== user.id) {
      throw new ApiError(404, "Transfert introuvable.");
    }
    if (!["PENDING", "MATCHING"].includes(transfer.status)) {
      return NextResponse.json({ ok: true, status: transfer.status });
    }

    after(async () => {
      try {
        await matchTransfer(id);
      } catch (error) {
        console.error("[transfer] resume failed", error);
      }
    });

    return NextResponse.json({ ok: true, status: "MATCHING" });
  } catch (error) {
    return jsonError(error);
  }
}
