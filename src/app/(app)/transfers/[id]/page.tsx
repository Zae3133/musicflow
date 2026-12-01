import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  TransferDetail,
  type TransferItemView,
  type TransferView,
} from "@/components/transfer-detail";

export const metadata: Metadata = { title: "Transfert" };

export default async function TransferDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) return null;
  const { id } = await params;

  const transfer = await db.transfer.findUnique({
    where: { id },
    include: { items: { orderBy: { position: "asc" } } },
  });
  if (!transfer || transfer.userId !== user.id) notFound();

  const view: TransferView = {
    id: transfer.id,
    sourcePlatform: transfer.sourcePlatform,
    targetPlatform: transfer.targetPlatform,
    status: transfer.status,
    totalItems: transfer.totalItems,
    completedItems: transfer.completedItems,
    failedItems: transfer.failedItems,
    skippedItems: transfer.skippedItems,
    targetPlaylistId: transfer.targetPlaylistId,
    targetPlaylistName: transfer.targetPlaylistName,
    error: transfer.error,
    createdAt: transfer.createdAt.toISOString(),
    finishedAt: transfer.finishedAt?.toISOString() ?? null,
    items: transfer.items.map(
      (item): TransferItemView => ({
        id: item.id,
        position: item.position,
        sourceTitle: item.sourceTitle,
        sourceArtist: item.sourceArtist,
        sourceAlbum: item.sourceAlbum,
        sourceDuration: item.sourceDuration,
        status: item.status,
        matchId: item.matchId,
        matchTitle: item.matchTitle,
        matchArtist: item.matchArtist,
        matchAlbum: item.matchAlbum,
        matchDuration: item.matchDuration,
        confidence: item.confidence,
        error: item.error,
        manual: item.manual,
      }),
    ),
  };

  return <TransferDetail initialTransfer={view} />;
}
