import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getConnector } from "@/lib/connectors/registry";
import { publicConnection, upsertConnection } from "@/lib/connections";
import type { OAuthTokens } from "@/lib/connectors/types";
import { ApiError, jsonError, readJson } from "@/lib/http";
import { rateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { appleMusicConnectSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) throw new ApiError(401, "Authentification requise.");

    const limit = rateLimit(`apple-connect:${user.id}`, 5, 60_000);
    if (!limit.ok) {
      throw new ApiError(429, "Trop de tentatives. Patientez une minute.");
    }

    const body = await readJson(request);
    const input = appleMusicConnectSchema.parse(body);

    const connector = getConnector("apple-music");
    if (!connector.isConfigured()) {
      throw new ApiError(
        400,
        "Apple Music n'est pas configuré côté serveur.",
        "NOT_CONFIGURED",
      );
    }

    const tokens: OAuthTokens = {
      accessToken: input.musicUserToken,
      tokenType: "MusicUserToken",
    };
    const profile = await connector.getProfile(tokens);
    const record = await upsertConnection(
      user.id,
      "apple-music",
      tokens,
      profile,
    );
    await db.libraryCache.deleteMany({
      where: { userId: user.id, platform: "apple-music" },
    });

    return NextResponse.json(
      { ok: true, connection: publicConnection(record) },
      { status: 201, headers: rateLimitHeaders(limit) },
    );
  } catch (error) {
    return jsonError(error);
  }
}
