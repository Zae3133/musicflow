import { startOfMonth } from "date-fns";
import type { Transfer, TransferItem } from "@prisma/client";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/http";
import { getActiveConnection } from "@/lib/connections";
import type {
  ConnectorTrack,
  MusicConnector,
} from "@/lib/connectors/types";
import { normalizeText } from "@/lib/matching/normalize";
import {
  pickBestMatch,
  type SourceTrack,
} from "@/lib/matching/engine";
import { planFor } from "@/lib/plans";

export interface Selection {
  playlistId: string;
  playlistName: string;
}

export interface PrepareInput {
  sourcePlatform: string;
  targetPlatform: string;
  playlistName?: string;
  selections: Selection[];
}

export const TERMINAL_STATUSES = [
  "COMPLETED",
  "PARTIAL",
  "FAILED",
  "CANCELLED",
];

export async function createPreparedTransfer(
  userId: string,
  plan: string,
  input: PrepareInput,
): Promise<string> {
  if (input.sourcePlatform === input.targetPlatform) {
    throw new ApiError(
      400,
      "La plateforme source et la plateforme de destination doivent être différentes.",
    );
  }

  const limits = planFor(plan);
  if (limits.monthlyTransfers !== null) {
    const used = await db.transfer.count({
      where: {
        userId,
        createdAt: { gte: startOfMonth(new Date()) },
        status: { notIn: ["CANCELLED"] },
      },
    });
    if (used >= limits.monthlyTransfers) {
      throw new ApiError(
        402,
        `Limite du plan ${limits.name} atteinte (${limits.monthlyTransfers} transferts/mois). Passez au plan Pro pour continuer.`,
        "PLAN_LIMIT",
      );
    }
  }

  const source = await getActiveConnection(userId, input.sourcePlatform);
  if (!source) {
    throw new ApiError(
      400,
      "Connectez d'abord votre compte source.",
      "SOURCE_NOT_CONNECTED",
    );
  }
  const target = await getActiveConnection(userId, input.targetPlatform);
  if (!target) {
    throw new ApiError(
      400,
      "Connectez d'abord votre compte de destination.",
      "TARGET_NOT_CONNECTED",
    );
  }
  if (!target.connector.isConfigured()) {
    throw new ApiError(
      400,
      `La plateforme cible ${input.targetPlatform} n'est pas disponible.`,
      "TARGET_UNAVAILABLE",
    );
  }

  const tracks: ConnectorTrack[] = [];
  const seen = new Set<string>();
  for (const selection of input.selections) {
    const playlistTracks = await source.connector.getPlaylistTracks(
      source.tokens,
      selection.playlistId,
    );
    for (const track of playlistTracks) {
      const key = `${normalizeText(track.title)}::${normalizeText(track.artist)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      tracks.push(track);
    }
  }

  if (tracks.length === 0) {
    throw new ApiError(400, "Aucun titre trouvé dans la sélection.", "EMPTY_SELECTION");
  }
  if (tracks.length > limits.maxTracksPerTransfer) {
    throw new ApiError(
      402,
      `Votre plan ${limits.name} est limité à ${limits.maxTracksPerTransfer} titres par transfert (sélection : ${tracks.length}).`,
      "PLAN_LIMIT",
    );
  }

  const transfer = await db.transfer.create({
    data: {
      userId,
      sourcePlatform: input.sourcePlatform,
      targetPlatform: input.targetPlatform,
      status: "PENDING",
      totalItems: tracks.length,
      targetPlaylistName:
        input.playlistName ??
        `${input.selections[0]?.playlistName ?? "Playlist"} — MusicFlow`,
      items: {
        create: tracks.map((track, index) => ({
          position: index,
          sourceTitle: track.title,
          sourceArtist: track.artist,
          sourceAlbum: track.album ?? null,
          sourceDuration: track.duration ?? null,
          sourceTrackId: track.id,
          status: "PENDING",
        })),
      },
    },
  });

  return transfer.id;
}

function toSourceTrack(item: TransferItem): SourceTrack {
  return {
    title: item.sourceTitle,
    artist: item.sourceArtist,
    album: item.sourceAlbum ?? undefined,
    duration: item.sourceDuration ?? undefined,
  };
}

async function mapWithConcurrency<T>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<void>,
): Promise<void> {
  let cursor = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }).map(
    async () => {
      for (;;) {
        const index = cursor;
        cursor += 1;
        if (index >= items.length) return;
        await worker(items[index]!, index);
      }
    },
  );
  await Promise.all(runners);
}

export async function matchTransfer(transferId: string): Promise<void> {
  const transfer = await db.transfer.findUnique({
    where: { id: transferId },
    include: { items: true },
  });
  if (!transfer) return;
  if (!["PENDING", "MATCHING"].includes(transfer.status)) return;

  await db.transfer.update({
    where: { id: transferId },
    data: { status: "MATCHING", startedAt: transfer.startedAt ?? new Date() },
  });

  const target = await getActiveConnection(
    transfer.userId,
    transfer.targetPlatform,
  );
  if (!target) {
    await db.transfer.update({
      where: { id: transferId },
      data: {
        status: "FAILED",
        error: "Compte de destination déconnecté.",
        finishedAt: new Date(),
      },
    });
    return;
  }

  const connector: MusicConnector = target.connector;
  if (!connector.isConfigured()) {
    await db.transfer.update({
      where: { id: transferId },
      data: {
        status: "FAILED",
        error: "La plateforme de destination n'est pas configurée.",
        finishedAt: new Date(),
      },
    });
    return;
  }

  const pending = transfer.items.filter((item) =>
    ["PENDING", "FAILED"].includes(item.status),
  );

  try {
    await mapWithConcurrency(pending, 3, async (item) => {
      try {
        const query = `${item.sourceTitle} ${item.sourceArtist}`.trim();
        const candidates = await connector.searchTrack(
          target.tokens,
          query,
          8,
        );
        const { best } = pickBestMatch(toSourceTrack(item), candidates);
        if (!best) {
          await db.transferItem.update({
            where: { id: item.id },
            data: {
              status: "NOT_FOUND",
              confidence: 0,
              error: "Aucun résultat sur la plateforme de destination.",
            },
          });
          return;
        }
        await db.transferItem.update({
          where: { id: item.id },
          data: {
            status: best.status,
            matchId: best.candidate.id,
            matchTitle: best.candidate.title,
            matchArtist: best.candidate.artist,
            matchAlbum: best.candidate.album ?? null,
            matchDuration: best.candidate.duration ?? null,
            confidence: best.score,
            error:
              best.status === "NEEDS_REVIEW"
                ? "Correspondance incertaine — vérifiez manuellement."
                : null,
          },
        });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Erreur inconnue";
        await db.transferItem.update({
          where: { id: item.id },
          data: { status: "FAILED", error: message.slice(0, 500) },
        });
      }
    });
  } catch (error) {
    await db.transfer.update({
      where: { id: transferId },
      data: {
        status: "FAILED",
        error:
          error instanceof Error ? error.message.slice(0, 500) : "Erreur inconnue",
        finishedAt: new Date(),
      },
    });
    return;
  }

  const items = await db.transferItem.findMany({ where: { transferId } });
  const matched = items.filter((item) => item.status === "MATCHED").length;
  const failed = items.filter((item) =>
    ["NOT_FOUND", "FAILED"].includes(item.status),
  ).length;

  await db.transfer.update({
    where: { id: transferId },
    data: {
      status: "REVIEW",
      completedItems: matched,
      failedItems: failed,
    },
  });
}

export async function executeTransfer(
  transferId: string,
  userId: string,
): Promise<Transfer> {
  const transfer = await db.transfer.findUnique({
    where: { id: transferId },
    include: { items: { orderBy: { position: "asc" } } },
  });
  if (!transfer || transfer.userId !== userId) {
    throw new ApiError(404, "Transfert introuvable.");
  }
  if (transfer.status === "TRANSFERRING") {
    throw new ApiError(409, "Ce transfert est déjà en cours.", "ALREADY_RUNNING");
  }
  if (!["REVIEW", "PARTIAL", "FAILED", "COMPLETED"].includes(transfer.status)) {
    throw new ApiError(
      409,
      "Le transfert doit d'abord être analysé avant d'être exécuté.",
      "NOT_READY",
    );
  }

  const target = await getActiveConnection(userId, transfer.targetPlatform);
  if (!target) {
    throw new ApiError(400, "Reconnectez la plateforme de destination.");
  }

  const accepted = transfer.items.filter(
    (item) =>
      ["MATCHED"].includes(item.status) &&
      item.matchId &&
      item.matchTitle,
  );
  if (accepted.length === 0) {
    throw new ApiError(
      400,
      "Aucun titre validé à transférer. Acceptez ou corrigez des correspondances.",
      "NO_MATCHES",
    );
  }

  await db.transfer.update({
    where: { id: transferId },
    data: {
      status: "TRANSFERRING",
      error: null,
      startedAt: transfer.startedAt ?? new Date(),
      failedItems: 0,
      completedItems: 0,
    },
  });

  let playlistId = transfer.targetPlaylistId;
  let playlistName = transfer.targetPlaylistName;
  try {
    if (!playlistId) {
      const playlist = await target.connector.createPlaylist(
        target.tokens,
        playlistName ?? "Transfert MusicFlow",
        "Playlist créée automatiquement par MusicFlow.",
        target.record.providerAccountId,
      );
      playlistId = playlist.id;
      playlistName = playlist.name;
      await db.transfer.update({
        where: { id: transferId },
        data: { targetPlaylistId: playlistId, targetPlaylistName: playlistName },
      });
    }
  } catch (error) {
    await db.transfer.update({
      where: { id: transferId },
      data: {
        status: "FAILED",
        error:
          error instanceof Error
            ? `Création de playlist impossible : ${error.message}`.slice(0, 500)
            : "Création de playlist impossible.",
        finishedAt: new Date(),
      },
    });
    throw error;
  }

  let transferred = 0;
  let failed = 0;

  for (let i = 0; i < accepted.length; i += 50) {
    const chunk = accepted.slice(i, i + 50);
    try {
      await target.connector.addTracks(
        target.tokens,
        playlistId!,
        chunk.map((item) => item.matchId!),
      );
      await db.transferItem.updateMany({
        where: { id: { in: chunk.map((item) => item.id) } },
        data: { status: "TRANSFERRED", error: null },
      });
      transferred += chunk.length;
    } catch (error) {
      const message =
        error instanceof Error ? error.message.slice(0, 500) : "Erreur inconnue";
      await db.transferItem.updateMany({
        where: { id: { in: chunk.map((item) => item.id) } },
        data: { status: "FAILED", error: message },
      });
      failed += chunk.length;
    }
    await db.transfer.update({
      where: { id: transferId },
      data: { completedItems: transferred, failedItems: failed },
    });
  }

  const status =
    failed === 0
      ? "COMPLETED"
      : transferred === 0
        ? "FAILED"
        : "PARTIAL";

  return db.transfer.update({
    where: { id: transferId },
    data: {
      status,
      completedItems: transferred,
      failedItems: failed,
      finishedAt: new Date(),
    },
  });
}

export async function setManualMatch(
  userId: string,
  transferId: string,
  itemId: string,
  match: {
    matchId: string | null;
    matchTitle: string | null;
    matchArtist?: string | null;
    matchAlbum?: string | null;
    matchDuration?: number | null;
    confidence?: number;
  },
) {
  const transfer = await db.transfer.findUnique({ where: { id: transferId } });
  if (!transfer || transfer.userId !== userId) {
    throw new ApiError(404, "Transfert introuvable.");
  }
  if (!["REVIEW", "PARTIAL", "COMPLETED", "FAILED"].includes(transfer.status)) {
    throw new ApiError(409, "Ce transfert ne peut plus être modifié.");
  }
  const item = await db.transferItem.findUnique({ where: { id: itemId } });
  if (!item || item.transferId !== transferId) {
    throw new ApiError(404, "Titre introuvable.");
  }

  await db.transferItem.update({
    where: { id: itemId },
    data: match.matchId
      ? {
          status: "MATCHED",
          manual: true,
          matchId: match.matchId,
          matchTitle: match.matchTitle,
          matchArtist: match.matchArtist ?? item.matchArtist,
          matchAlbum: match.matchAlbum ?? null,
          matchDuration: match.matchDuration ?? null,
          confidence: match.confidence ?? 100,
          error: null,
        }
      : {
          status: "NOT_FOUND",
          manual: true,
          matchId: null,
          matchTitle: null,
          matchArtist: null,
          matchAlbum: null,
          matchDuration: null,
          confidence: 0,
          error: "Correspondance rejetée manuellement.",
        },
  });

  const items = await db.transferItem.findMany({ where: { transferId } });
  const matched = items.filter((entry) => entry.status === "MATCHED").length;
  const failedCount = items.filter((entry) =>
    ["NOT_FOUND", "FAILED"].includes(entry.status),
  ).length;

  return db.transfer.update({
    where: { id: transferId },
    data: { completedItems: matched, failedItems: failedCount },
  });
}

export async function cancelTransfer(transferId: string, userId: string) {
  const transfer = await db.transfer.findUnique({ where: { id: transferId } });
  if (!transfer || transfer.userId !== userId) {
    throw new ApiError(404, "Transfert introuvable.");
  }
  if (TERMINAL_STATUSES.includes(transfer.status)) {
    throw new ApiError(409, "Ce transfert est déjà terminé.");
  }
  return db.transfer.update({
    where: { id: transferId },
    data: { status: "CANCELLED", finishedAt: new Date() },
  });
}

export async function searchTargetTracks(
  userId: string,
  platform: string,
  query: string,
  limit = 8,
): Promise<ConnectorTrack[]> {
  const connection = await getActiveConnection(userId, platform);
  if (!connection) {
    throw new ApiError(400, "Connectez la plateforme pour rechercher.");
  }
  return connection.connector.searchTrack(connection.tokens, query, limit);
}
