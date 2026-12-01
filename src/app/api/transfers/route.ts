import { NextResponse } from "next/server";
import { after } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ApiError, jsonError, readJson } from "@/lib/http";
import { rateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { prepareTransferSchema } from "@/lib/validation";
import {
  createPreparedTransfer,
  matchTransfer,
} from "@/lib/transfers";

export const maxDuration = 60;

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) throw new ApiError(401, "Authentification requise.");

    const transfers = await db.transfer.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ transfers });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) throw new ApiError(401, "Authentification requise.");

    const limit = rateLimit(`transfer-create:${user.id}`, 5, 60_000);
    if (!limit.ok) {
      throw new ApiError(429, "Trop de transferts lancés. Patientez une minute.");
    }

    const body = await readJson(request);
    const input = prepareTransferSchema.parse(body);

    const transferId = await createPreparedTransfer(user.id, user.plan, input);

    after(async () => {
      try {
        await matchTransfer(transferId);
      } catch (error) {
        console.error("[transfer] background matching failed", error);
      }
    });

    return NextResponse.json(
      { id: transferId, status: "MATCHING" },
      { status: 201, headers: rateLimitHeaders(limit) },
    );
  } catch (error) {
    return jsonError(error);
  }
}
