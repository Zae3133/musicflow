import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { ApiError, jsonError, readJson } from "@/lib/http";
import { platformIdSchema } from "@/lib/validation";
import { rateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { searchTargetTracks } from "@/lib/transfers";

const bodySchema = z.object({
  platform: platformIdSchema,
  query: z.string().trim().min(1).max(200),
  limit: z.number().int().min(1).max(10).optional(),
});

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) throw new ApiError(401, "Authentification requise.");

    const limit = rateLimit(`search:${user.id}`, 60, 60_000);
    if (!limit.ok) throw new ApiError(429, "Trop de recherches, patientez.");

    const body = bodySchema.parse(await readJson(request));
    const candidates = await searchTargetTracks(
      user.id,
      body.platform,
      body.query,
      body.limit ?? 8,
    );

    return NextResponse.json(
      { candidates },
      { headers: rateLimitHeaders(limit) },
    );
  } catch (error) {
    return jsonError(error);
  }
}
