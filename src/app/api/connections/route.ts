import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getConnector } from "@/lib/connectors/registry";
import { publicConnection } from "@/lib/connections";
import { ApiError, jsonError } from "@/lib/http";
import { PLATFORMS } from "@/lib/platforms";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) throw new ApiError(401, "Authentification requise.");

    const rows = await db.platformConnection.findMany({
      where: { userId: user.id },
    });
    const byPlatform = new Map(rows.map((row) => [row.platform, row]));

    const platforms = PLATFORMS.map((platform) => {
      const row = byPlatform.get(platform.id);
      return {
        ...platform,
        configured: getConnector(platform.id).isConfigured(),
        connection: row ? publicConnection(row) : null,
      };
    });

    return NextResponse.json({ platforms });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) throw new ApiError(401, "Authentification requise.");

    const platform = new URL(request.url).searchParams.get("platform");
    if (!platform) throw new ApiError(400, "Paramètre platform manquant.");

    await db.platformConnection.deleteMany({
      where: { userId: user.id, platform },
    });
    await db.libraryCache.deleteMany({ where: { userId: user.id, platform } });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
