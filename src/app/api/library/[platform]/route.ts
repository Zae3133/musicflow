import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getActiveConnection } from "@/lib/connections";
import { ApiError, jsonError } from "@/lib/http";
import { getPlatform } from "@/lib/platforms";
import { rateLimit, rateLimitHeaders } from "@/lib/rate-limit";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ platform: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) throw new ApiError(401, "Authentification requise.");

    const limit = rateLimit(`library:${user.id}`, 30, 60_000);
    if (!limit.ok) throw new ApiError(429, "Trop de requêtes, patientez un instant.");

    const { platform } = await params;
    const meta = getPlatform(platform);
    if (!meta) throw new ApiError(404, "Plateforme inconnue.");
    if (!meta.capabilities.readLibrary) {
      throw new ApiError(
        400,
        meta.limitation ?? "Cette plateforme ne permet pas de lire la bibliothèque.",
        "PLATFORM_UNSUPPORTED",
      );
    }

    const connection = await getActiveConnection(user.id, platform);
    if (!connection) {
      throw new ApiError(400, "Connectez d'abord cette plateforme.", "NOT_CONNECTED");
    }

    const playlists = await connection.connector.listPlaylists(connection.tokens);
    const trackCount = playlists.reduce(
      (total, playlist) => total + (playlist.trackCount ?? 0),
      0,
    );

    await db.libraryCache.upsert({
      where: { userId_platform: { userId: user.id, platform } },
      create: {
        userId: user.id,
        platform,
        playlistCount: playlists.length,
        trackCount,
      },
      update: {
        playlistCount: playlists.length,
        trackCount,
      },
    });

    return NextResponse.json(
      { platform, playlists, trackCount },
      { headers: rateLimitHeaders(limit) },
    );
  } catch (error) {
    return jsonError(error);
  }
}
