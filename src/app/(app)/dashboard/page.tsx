import type { Metadata } from "next";
import Link from "next/link";
import { startOfMonth } from "date-fns";
import {
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Disc3,
  ListMusic,
  Plug,
  Plus,
  Sparkles,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { PLATFORMS } from "@/lib/platforms";
import { planFor } from "@/lib/plans";
import { formatRelative } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { PlatformIcon } from "@/components/platform-icon";
import { TransferStatusBadge } from "@/components/status-badge";

export const metadata: Metadata = { title: "Tableau de bord" };

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Plug;
  label: string;
  value: number;
  hint: string;
}) {
  return (
    <Card className="relative overflow-hidden">
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
            {label}
          </p>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/10 text-violet-300">
            <Icon className="h-4 w-4" />
          </div>
        </div>
        <p className="mt-3 font-display text-3xl font-bold tabular-nums">{value}</p>
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const [connections, libraries, recentTransfers, totalTransfers, monthlyTransfers] =
    await Promise.all([
      db.platformConnection.findMany({ where: { userId: user.id } }),
      db.libraryCache.findMany({ where: { userId: user.id } }),
      db.transfer.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      db.transfer.count({ where: { userId: user.id } }),
      db.transfer.count({
        where: {
          userId: user.id,
          createdAt: { gte: startOfMonth(new Date()) },
          status: { notIn: ["CANCELLED"] },
        },
      }),
    ]);

  const playlistCount = libraries.reduce(
    (total, library) => total + library.playlistCount,
    0,
  );
  const trackCount = libraries.reduce(
    (total, library) => total + library.trackCount,
    0,
  );
  const transferredTracks = recentTransfers
    .filter((transfer) => ["COMPLETED", "PARTIAL"].includes(transfer.status))
    .reduce((total, transfer) => total + transfer.completedItems, 0);

  const limits = planFor(user.plan);
  const usage =
    limits.monthlyTransfers === null
      ? 0
      : Math.min(100, (monthlyTransfers / limits.monthlyTransfers) * 100);

  const connectedPlatforms = connections
    .map((connection) => PLATFORMS.find((platform) => platform.id === connection.platform))
    .filter(Boolean);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-violet-300">
            Tableau de bord
          </p>
          <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
            Bonjour, {user.name.split(" ")[0]}.
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Voici l'état réel de vos connexions et de vos transferts.
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="secondary">
            <Link href="/connections">
              <Plug className="h-4 w-4" />
              Plateformes
            </Link>
          </Button>
          <Button asChild>
            <Link href="/transfer">
              <Plus className="h-4 w-4" />
              Nouveau transfert
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={Plug}
          label="Plateformes"
          value={connections.length}
          hint={`${connectedPlatforms.map((platform) => platform!.name).join(", ") || "Aucune connectée"}`}
        />
        <StatCard
          icon={ListMusic}
          label="Playlists"
          value={playlistCount}
          hint="Bibliothèques synchronisées"
        />
        <StatCard
          icon={Disc3}
          label="Titres"
          value={trackCount}
          hint={`${transferredTracks} transférés récemment`}
        />
        <StatCard
          icon={ArrowLeftRight}
          label="Transferts"
          value={totalTransfers}
          hint={`${monthlyTransfers} ce mois-ci`}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Transferts récents</CardTitle>
            <Link
              href="/transfers"
              className="flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              Tout voir
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {recentTransfers.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-white/10 py-12 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-500/10 text-violet-300">
                  <ArrowLeftRight className="h-5 w-5" />
                </div>
                <p className="mt-4 text-sm font-medium">Aucun transfert pour l'instant</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Connectez deux plateformes puis lancez votre premier transfert.
                </p>
                <Button asChild size="sm" className="mt-4">
                  <Link href="/transfer">Commencer</Link>
                </Button>
              </div>
            ) : (
              <ul className="divide-y divide-white/[0.06]">
                {recentTransfers.map((transfer) => (
                  <li key={transfer.id}>
                    <Link
                      href={`/transfers/${transfer.id}`}
                      className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-white/[0.03]"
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
                          {formatRelative(transfer.createdAt)}
                        </p>
                      </div>
                      <TransferStatusBadge status={transfer.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Votre plan</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">
                  {limits.name === "Free" ? "Transferts ce mois" : "Transferts"}
                </span>
                <Badge variant={user.plan === "PRO" ? "primary" : "muted"}>
                  {limits.monthlyTransfers === null
                    ? "Illimité"
                    : `${monthlyTransfers}/${limits.monthlyTransfers}`}
                </Badge>
              </div>
              {limits.monthlyTransfers !== null && (
                <Progress value={usage} />
              )}
              {user.plan === "FREE" && (
                <Link
                  href="/billing"
                  className="flex items-center justify-between rounded-lg border border-violet-500/25 bg-violet-500/[0.08] px-3 py-2.5 text-sm text-violet-100 transition-colors hover:bg-violet-500/[0.14]"
                >
                  <span className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4" />
                    Passer au Pro
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Plateformes connectées</CardTitle>
            </CardHeader>
            <CardContent>
              {connections.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Aucune plateforme connectée.{" "}
                  <Link href="/connections" className="text-violet-300 hover:underline">
                    Connecter maintenant
                  </Link>
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {connections.map((connection) => {
                    const meta = PLATFORMS.find(
                      (platform) => platform.id === connection.platform,
                    );
                    return (
                      <li key={connection.id} className="flex items-center gap-3">
                        <PlatformIcon platform={connection.platform} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {meta?.name ?? connection.platform}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {connection.displayName}
                          </p>
                        </div>
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
