import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ApiError, jsonError } from "@/lib/http";
import { cancelTransfer } from "@/lib/transfers";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) throw new ApiError(401, "Authentification requise.");

    const { id } = await params;
    const transfer = await db.transfer.findUnique({
      where: { id },
      include: { items: { orderBy: { position: "asc" } } },
    });
    if (!transfer || transfer.userId !== user.id) {
      throw new ApiError(404, "Transfert introuvable.");
    }
    return NextResponse.json({ transfer });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) throw new ApiError(401, "Authentification requise.");
    const { id } = await params;
    const transfer = await cancelTransfer(id, user.id);
    return NextResponse.json({ transfer });
  } catch (error) {
    return jsonError(error);
  }
}
