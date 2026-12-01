import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { ApiError, jsonError } from "@/lib/http";
import { rateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { executeTransfer } from "@/lib/transfers";

export const maxDuration = 300;

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) throw new ApiError(401, "Authentification requise.");

    const limit = rateLimit(`transfer-execute:${user.id}`, 5, 60_000);
    if (!limit.ok) throw new ApiError(429, "Trop de requêtes, patientez.");

    const { id } = await params;
    const transfer = await executeTransfer(id, user.id);

    return NextResponse.json(
      {
        transfer: {
          id: transfer.id,
          status: transfer.status,
          completedItems: transfer.completedItems,
          failedItems: transfer.failedItems,
          targetPlaylistId: transfer.targetPlaylistId,
          targetPlaylistName: transfer.targetPlaylistName,
        },
      },
      { headers: rateLimitHeaders(limit) },
    );
  } catch (error) {
    return jsonError(error);
  }
}
