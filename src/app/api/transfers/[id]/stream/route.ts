import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getAppUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const TERMINAL = ["COMPLETED", "PARTIAL", "FAILED", "CANCELLED"];

/**
 * Server-Sent Events stream of a transfer's live progress.
 * Polls the database (source of truth) every second.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }
  const { id } = await params;
  const initial = await db.transfer.findUnique({ where: { id } });
  if (!initial || initial.userId !== user.id) {
    return new Response("Not found", { status: 404 });
  }

  const encoder = new TextEncoder();
  const startedAt = Date.now();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;

      const close = () => {
        if (closed) return;
        closed = true;
        clearInterval(timer);
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };

      const send = async () => {
        if (closed) return;
        try {
          const transfer = await db.transfer.findUnique({
            where: { id },
            select: {
              status: true,
              totalItems: true,
              completedItems: true,
              failedItems: true,
              skippedItems: true,
              error: true,
              targetPlaylistId: true,
              targetPlaylistName: true,
              finishedAt: true,
            },
          });
          if (!transfer) {
            close();
            return;
          }
          const items = await db.transferItem.groupBy({
            by: ["status"],
            where: { transferId: id },
            _count: { _all: true },
          });
          const counts = Object.fromEntries(
            items.map((entry) => [entry.status, entry._count._all]),
          );
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ transfer, counts })}\n\n`,
            ),
          );
          if (TERMINAL.includes(transfer.status)) close();
        } catch {
          close();
        }
      };

      const timer = setInterval(() => {
        if (Date.now() - startedAt > 5 * 60_000) {
          close();
          return;
        }
        void send();
      }, 1000);

      request.signal.addEventListener("abort", close);
      void send();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
      "Access-Control-Allow-Origin": getAppUrl(),
    },
  });
}
