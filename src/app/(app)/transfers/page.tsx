import type { Metadata } from "next";
import Link from "next/link";
import { subDays } from "date-fns";
import { ArrowRight, ArrowUpRight, Plus } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { planFor } from "@/lib/plans";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PlatformIcon } from "@/components/platform-icon";
import { TransferStatusBadge } from "@/components/status-badge";

export const metadata: Metadata = { title: "Historique" };

export default async function TransfersPage() {
  const user = await getCurrentUser();
  if (!user) return null;
  const limits = planFor(user.plan);

  const transfers = await db.transfer.findMany({
    where: {
      userId: user.id,
      ...(limits.historyDays
        ? { createdAt: { gte: subDays(new Date(), limits.historyDays) } }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-violet-300">
            Historique
          </p>
          <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Vos transferts</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {limits.historyDays
              ? `Plan ${limits.name} : historique limité aux ${limits.historyDays} derniers jours.`
              : "Historique complet de vos transferts."}
          </p>
        </div>
        <Button asChild>
          <Link href="/transfer">
            <Plus className="h-4 w-4" />
            Nouveau transfert
          </Link>
        </Button>
      </div>

      {transfers.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 py-20 text-center">
          <p className="text-sm font-medium">Aucun transfert</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Vos transferts apparaîtront ici avec leur état détaillé.
          </p>
          <Button asChild size="sm" className="mt-4">
            <Link href="/transfer">Lancer un transfert</Link>
          </Button>
        </div>
      ) : (
        <Card>
          <CardContent className="p-2">
            <ul className="divide-y divide-white/[0.06]">
              {transfers.map((transfer) => {
                const progress =
                  transfer.totalItems === 0
                    ? 0
                    : Math.round(
                        (transfer.completedItems / transfer.totalItems) * 100,
                      );
                return (
                  <li key={transfer.id}>
                    <Link
                      href={`/transfers/${transfer.id}`}
                      className="flex flex-col gap-3 rounded-lg px-3 py-4 transition-colors hover:bg-white/[0.03] sm:flex-row sm:items-center"
                    >
                      <div className="flex items-center">
                        <PlatformIcon platform={transfer.sourcePlatform} size="sm" />
                        <ArrowRight className="mx-1 h-3.5 w-3.5 text-muted-foreground" />
                        <PlatformIcon platform={transfer.targetPlatform} size="sm" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {transfer.targetPlaylistName ?? "Transfert"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {transfer.completedItems}/{transfer.totalItems} titres ·{" "}
                          {formatDate(transfer.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="hidden w-28 sm:block">
                          <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-emerald-400"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>
                        <TransferStatusBadge status={transfer.status} />
                        <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
