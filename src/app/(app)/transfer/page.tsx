import type { Metadata } from "next";
import Link from "next/link";
import { Info } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getConnector } from "@/lib/connectors/registry";
import { PLATFORMS } from "@/lib/platforms";
import { planFor } from "@/lib/plans";
import { TransferWizard, type WizardConnection } from "@/components/transfer-wizard";

export const metadata: Metadata = { title: "Nouveau transfert" };

export default async function TransferPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const rows = await db.platformConnection.findMany({
    where: { userId: user.id },
  });

  const connections: WizardConnection[] = rows
    .map((row): WizardConnection | null => {
      const meta = PLATFORMS.find((platform) => platform.id === row.platform);
      if (!meta) return null;
      const configured = getConnector(meta.id).isConfigured();
      return {
        platform: meta.id,
        name: meta.name,
        displayName: row.displayName,
        canSource: configured && meta.capabilities.readLibrary,
        canTarget: configured && meta.capabilities.search && meta.capabilities.createPlaylist,
      };
    })
    .filter((entry): entry is WizardConnection => entry !== null);

  const limits = planFor(user.plan);
  const sources = connections.filter((entry) => entry.canSource);
  const targets = connections.filter((entry) => entry.canTarget);

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-violet-300">
          Nouveau transfert
        </p>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
          Déplacez votre musique
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          Un parcours guidé en cinq étapes. L'analyse et le transfert utilisent
          réellement les API de vos plateformes connectées.
        </p>
      </div>

      {sources.length === 0 || targets.length === 0 ? (
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.07] p-6">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <div>
              <p className="text-sm font-medium text-amber-100">
                Deux plateformes compatibles sont nécessaires.
              </p>
              <p className="mt-1 text-xs text-amber-100/70">
                Une source lisible et une destination capable de créer des playlists.
                Spotify, Deezer et SoundCloud sont disponibles dès que leurs
                identifiants sont configurés.
              </p>
              <Link
                href="/connections"
                className="mt-3 inline-flex text-xs font-medium text-amber-200 underline-offset-4 hover:underline"
              >
                Gérer mes plateformes
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <TransferWizard
          connections={connections}
          maxTracks={limits.maxTracksPerTransfer}
          planName={limits.name}
        />
      )}
    </div>
  );
}
