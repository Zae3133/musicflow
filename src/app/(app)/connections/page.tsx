import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Plug, ShieldCheck } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getConnector } from "@/lib/connectors/registry";
import { PLATFORMS } from "@/lib/platforms";
import { publicConnection } from "@/lib/connections";
import { Button } from "@/components/ui/button";
import { ConnectionsGrid, type ConnectionView } from "@/components/connections-grid";

export const metadata: Metadata = { title: "Plateformes" };

export default async function ConnectionsPage({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; error?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) return null;
  const { connected, error } = await searchParams;

  const rows = await db.platformConnection.findMany({
    where: { userId: user.id },
  });
  const byPlatform = new Map(rows.map((row) => [row.platform, row]));

  const platforms: ConnectionView[] = PLATFORMS.map((platform) => {
    const row = byPlatform.get(platform.id);
    return {
      ...platform,
      configured: getConnector(platform.id).isConfigured(),
      connection: row ? publicConnection(row) : null,
    };
  });

  const connectedCount = rows.length;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-violet-300">
          Plateformes
        </p>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Vos connexions</h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          Connectez vos comptes via OAuth. Les tokens sont chiffrés au repos et ne
          quittent jamais le serveur. {connectedCount} plateforme
          {connectedCount > 1 ? "s" : ""} connectée{connectedCount > 1 ? "s" : ""}.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
        <ShieldCheck className="h-4 w-4 text-emerald-400" />
        <p className="flex-1 text-xs text-muted-foreground">
          Aucun secret n'est exposé au frontend. Les échanges OAuth utilisent un
          état signé et PKCE lorsque la plateforme l'exige.
        </p>
        <Button asChild size="sm" variant="secondary">
          <Link href="/transfer">
            Nouveau transfert
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>

      <ConnectionsGrid
        platforms={platforms}
        notice={connected}
        error={error}
      />

      {connectedCount < 2 && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-violet-500/25 bg-violet-500/[0.07] p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <Plug className="mt-0.5 h-4 w-4 text-violet-300" />
            <p className="text-sm text-violet-100/90">
              Il faut au moins deux plateformes connectées pour lancer un transfert.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
