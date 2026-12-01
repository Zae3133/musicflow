import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ApiError, jsonError } from "@/lib/http";

/** RGPD: data portability — exports the user's data as JSON (no tokens). */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) throw new ApiError(401, "Authentification requise.");

    const [connections, transfers, libraries] = await Promise.all([
      db.platformConnection.findMany({ where: { userId: user.id } }),
      db.transfer.findMany({
        where: { userId: user.id },
        include: { items: true },
        orderBy: { createdAt: "desc" },
      }),
      db.libraryCache.findMany({ where: { userId: user.id } }),
    ]);

    const payload = {
      exportedAt: new Date().toISOString(),
      account: {
        id: user.id,
        email: user.email,
        name: user.name,
        plan: user.plan,
        createdAt: user.createdAt,
      },
      connections: connections.map((connection) => ({
        platform: connection.platform,
        displayName: connection.displayName,
        connectedAt: connection.createdAt,
      })),
      libraries,
      transfers: transfers.map((transfer) => ({
        id: transfer.id,
        sourcePlatform: transfer.sourcePlatform,
        targetPlatform: transfer.targetPlatform,
        status: transfer.status,
        totalItems: transfer.totalItems,
        createdAt: transfer.createdAt,
        targetPlaylistName: transfer.targetPlaylistName,
        items: transfer.items.map((item) => ({
          sourceTitle: item.sourceTitle,
          sourceArtist: item.sourceArtist,
          status: item.status,
          matchTitle: item.matchTitle,
          matchArtist: item.matchArtist,
          confidence: item.confidence,
        })),
      })),
    };

    return new Response(JSON.stringify(payload, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="musicflow-export-${user.id}.json"`,
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
