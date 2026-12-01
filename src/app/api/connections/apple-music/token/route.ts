import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  appleMusicConfig,
  getAppleDeveloperToken,
} from "@/lib/apple-music";
import { ApiError, jsonError } from "@/lib/http";
import { rateLimit, rateLimitHeaders } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) throw new ApiError(401, "Authentification requise.");

    const limit = rateLimit(`apple-token:${user.id}`, 10, 60_000);
    if (!limit.ok) {
      throw new ApiError(429, "Trop de requêtes. Patientez un instant.");
    }

    const config = appleMusicConfig();
    if (!config.configured) {
      throw new ApiError(
        400,
        "Apple Music n'est pas configuré côté serveur. Renseignez APPLE_MUSIC_TEAM_ID, APPLE_MUSIC_KEY_ID et la clé .p8.",
        "NOT_CONFIGURED",
      );
    }

    const token = await getAppleDeveloperToken();
    return NextResponse.json(
      { token, storefront: config.storefront },
      { headers: rateLimitHeaders(limit) },
    );
  } catch (error) {
    return jsonError(error);
  }
}
