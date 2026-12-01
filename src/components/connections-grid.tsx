"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Info,
  Loader2,
  Plug,
  Unplug,
} from "lucide-react";
import { toast } from "sonner";
import type { PlatformMeta } from "@/lib/platforms";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PlatformIcon } from "@/components/platform-icon";
import { AppleMusicConnect } from "@/components/apple-music-connect";

export interface ConnectionView extends PlatformMeta {
  configured: boolean;
  connection: {
    displayName: string;
    connectedAt: string;
  } | null;
}

const STATUS: Record<
  string,
  { label: string; variant: "success" | "primary" | "warning" | "muted" | "destructive" }
> = {
  live: { label: "Disponible", variant: "success" },
  beta: { label: "Bêta", variant: "primary" },
  "requires-approval": { label: "Approbation requise", variant: "warning" },
  "requires-setup": { label: "Compte développeur", variant: "warning" },
  unsupported: { label: "Non disponible", variant: "muted" },
};

export function ConnectionsGrid({
  platforms,
  notice,
  error,
}: {
  platforms: ConnectionView[];
  notice?: string;
  error?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);

  useEffect(() => {
    if (notice) {
      const platform = platforms.find((entry) => entry.id === notice);
      toast.success(`${platform?.name ?? "Plateforme"} connectée.`);
    }
    if (error) toast.error(error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notice, error]);

  async function disconnect(platform: ConnectionView) {
    if (
      !window.confirm(
        `Déconnecter ${platform.name} ? Les tokens associés seront supprimés.`,
      )
    ) {
      return;
    }
    setPending(platform.id);
    try {
      const response = await fetch(
        `/api/connections?platform=${encodeURIComponent(platform.id)}`,
        { method: "DELETE" },
      );
      const data = await response.json();
      if (!response.ok) {
        toast.error(data?.error ?? "Déconnexion impossible.");
        return;
      }
      toast.success(`${platform.name} déconnecté.`);
      router.refresh();
    } catch {
      toast.error("Erreur réseau.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {platforms.map((platform) => {
        const connected = Boolean(platform.connection);
        const isClientAuth = Boolean(platform.capabilities.clientAuth);
        const status =
          isClientAuth && platform.configured
            ? STATUS.live
            : STATUS[platform.status];
        const canConnect =
          platform.configured &&
          platform.capabilities.oauth &&
          !["unsupported", "requires-setup"].includes(platform.status);
        const canClientConnect = isClientAuth && platform.configured;

        return (
          <Card key={platform.id} className="flex flex-col">
            <CardContent className="flex flex-1 flex-col p-5">
              <div className="flex items-start gap-3">
                <PlatformIcon platform={platform.id} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-semibold">{platform.name}</p>
                    {connected ? (
                      <span className="flex items-center gap-1 text-[11px] text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" /> Connecté
                      </span>
                    ) : (
                      <Badge variant={status.variant}>{status.label}</Badge>
                    )}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {platform.tagline}
                  </p>
                </div>
              </div>

              {connected && platform.connection ? (
                <div className="mt-4 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                  <p className="text-xs text-muted-foreground">Compte</p>
                  <p className="truncate text-sm">{platform.connection.displayName}</p>
                </div>
              ) : platform.configured ? (
                <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                  Connectez votre compte pour importer votre bibliothèque et
                  créer des playlists.
                </p>
              ) : (
                <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/[0.06] px-3 py-2 text-xs text-amber-100/80">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span>{platform.setup}</span>
                </div>
              )}

              {platform.limitation && (
                <div className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400/80" />
                  <span>{platform.limitation}</span>
                </div>
              )}

              <div className="mt-auto flex items-center gap-2 pt-4">
                {connected ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => disconnect(platform)}
                    disabled={pending === platform.id}
                  >
                    {pending === platform.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Unplug className="h-3.5 w-3.5" />
                    )}
                    Déconnecter
                  </Button>
                ) : canClientConnect ? (
                  <AppleMusicConnect />
                ) : canConnect ? (
                  <Button asChild size="sm">
                    <a href={`/api/connections/${platform.id}/authorize`}>
                      <Plug className="h-3.5 w-3.5" />
                      Connecter
                    </a>
                  </Button>
                ) : (
                  <Button size="sm" variant="secondary" disabled>
                    <Unplug className="h-3.5 w-3.5" />
                    {isClientAuth ? "Configuration requise" : "Indisponible"}
                  </Button>
                )}
                <Button asChild variant="ghost" size="sm">
                  <a
                    href={platform.docsUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    API
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
