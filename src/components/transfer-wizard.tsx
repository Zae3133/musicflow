"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Loader2,
  ListMusic,
  Search,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PlatformIcon } from "@/components/platform-icon";
import { cn } from "@/lib/utils";

export interface WizardConnection {
  platform: string;
  name: string;
  displayName: string;
  canSource: boolean;
  canTarget: boolean;
}

interface Playlist {
  id: string;
  name: string;
  description?: string;
  trackCount?: number;
  owner?: string;
}

const STEPS = [
  "Source",
  "Destination",
  "Contenus",
  "Vérification",
  "Transfert",
];

export function TransferWizard({
  connections,
  maxTracks,
  planName,
}: {
  connections: WizardConnection[];
  maxTracks: number;
  planName: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [source, setSource] = useState<string | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loadingPlaylists, setLoadingPlaylists] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [playlistName, setPlaylistName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const sourceConnection = connections.find((entry) => entry.platform === source);
  const targetConnection = connections.find((entry) => entry.platform === target);

  useEffect(() => {
    if (!source) return;
    let cancelled = false;
    setLoadingPlaylists(true);
    setError(null);
    setSelected(new Set());
    setPlaylists([]);
    setPlaylistName("");

    fetch(`/api/library/${source}`)
      .then(async (response) => {
        const data = await response.json();
        if (cancelled) return;
        if (!response.ok) {
          setError(data?.error ?? "Impossible de charger la bibliothèque.");
          return;
        }
        setPlaylists(data.playlists ?? []);
        if ((data.playlists ?? []).length > 0) {
          setPlaylistName(`${data.playlists[0].name} — MusicFlow`);
        }
      })
      .catch(() => {
        if (!cancelled) setError("Erreur réseau lors du chargement.");
      })
      .finally(() => {
        if (!cancelled) setLoadingPlaylists(false);
      });

    return () => {
      cancelled = true;
    };
  }, [source]);

  const filtered = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return playlists;
    return playlists.filter((playlist) =>
      playlist.name.toLowerCase().includes(value),
    );
  }, [playlists, query]);

  const selectedPlaylists = playlists.filter((playlist) =>
    selected.has(playlist.id),
  );
  const estimatedTracks = selectedPlaylists.reduce(
    (total, playlist) => total + (playlist.trackCount ?? 0),
    0,
  );
  const overLimit = estimatedTracks > maxTracks;

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const sourceOptions = connections.filter((entry) => entry.canSource);
  const targetOptions = connections.filter(
    (entry) => entry.canTarget && entry.platform !== source,
  );

  async function analyse() {
    if (!source || !target || selected.size === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourcePlatform: source,
          targetPlatform: target,
          playlistName: playlistName.trim() || undefined,
          selections: selectedPlaylists.map((playlist) => ({
            playlistId: playlist.id,
            playlistName: playlist.name,
          })),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data?.error ?? "Impossible de lancer l'analyse.");
        toast.error(data?.error ?? "Impossible de lancer l'analyse.");
        return;
      }
      toast.success("Analyse des correspondances lancée.");
      router.push(`/transfers/${data.id}`);
    } catch {
      setError("Erreur réseau. Réessayez.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <ol className="flex items-center gap-1 overflow-x-auto pb-1 no-scrollbar">
        {STEPS.map((label, index) => {
          const active = index === step;
          const done = index < step;
          return (
            <li key={label} className="flex items-center gap-1">
              <div
                className={cn(
                  "flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-colors",
                  active
                    ? "border-violet-500/40 bg-violet-500/15 text-violet-100"
                    : done
                      ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-300"
                      : "border-white/[0.07] bg-white/[0.02] text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-semibold",
                    active
                      ? "bg-violet-500 text-white"
                      : done
                        ? "bg-emerald-500 text-emerald-950"
                        : "bg-white/10",
                  )}
                >
                  {done ? <Check className="h-2.5 w-2.5" /> : index + 1}
                </span>
                {label}
              </div>
              {index < STEPS.length - 1 && (
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-white/15" />
              )}
            </li>
          );
        })}
      </ol>

      <Card>
        <CardContent className="p-6">
          {error && (
            <div className="mb-5 flex items-start gap-2 rounded-lg border border-red-500/25 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-200">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          {step === 0 && (
            <div>
              <h2 className="text-lg font-semibold">D'où viennent vos playlists ?</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Sélectionnez la plateforme source, connectée et lisible via son API.
              </p>
              {sourceOptions.length === 0 ? (
                <EmptyConnections />
              ) : (
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {sourceOptions.map((connection) => (
                    <button
                      key={connection.platform}
                      type="button"
                      onClick={() => {
                        setSource(connection.platform);
                        if (target === connection.platform) setTarget(null);
                        setStep(1);
                      }}
                      className={cn(
                        "flex items-center gap-3 rounded-xl border p-4 text-left transition-all hover:border-violet-500/40 hover:bg-white/[0.03]",
                        source === connection.platform
                          ? "border-violet-500/50 bg-violet-500/[0.08]"
                          : "border-white/[0.07] bg-white/[0.01]",
                      )}
                    >
                      <PlatformIcon platform={connection.platform} />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{connection.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {connection.displayName}
                        </p>
                      </div>
                      {source === connection.platform && (
                        <Check className="h-4 w-4 text-violet-300" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {step === 1 && (
            <div>
              <h2 className="text-lg font-semibold">Vers quelle plateforme ?</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                La destination doit permettre la recherche et la création de playlists.
              </p>
              {targetOptions.length === 0 ? (
                <div className="mt-5 rounded-lg border border-dashed border-white/10 p-6 text-center text-sm text-muted-foreground">
                  Aucune destination compatible connectée.{" "}
                  <a href="/connections" className="text-violet-300 hover:underline">
                    Connecter une plateforme
                  </a>
                  .
                </div>
              ) : (
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {targetOptions.map((connection) => (
                    <button
                      key={connection.platform}
                      type="button"
                      onClick={() => {
                        setTarget(connection.platform);
                        setStep(2);
                      }}
                      className={cn(
                        "flex items-center gap-3 rounded-xl border p-4 text-left transition-all hover:border-violet-500/40 hover:bg-white/[0.03]",
                        target === connection.platform
                          ? "border-violet-500/50 bg-violet-500/[0.08]"
                          : "border-white/[0.07] bg-white/[0.01]",
                      )}
                    >
                      <PlatformIcon platform={connection.platform} />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{connection.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {connection.displayName}
                        </p>
                      </div>
                      {target === connection.platform && (
                        <Check className="h-4 w-4 text-violet-300" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div>
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-semibold">Que souhaitez-vous transférer ?</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {sourceConnection?.name} → {targetConnection?.name}
                  </p>
                </div>
                <Badge variant={overLimit ? "destructive" : "muted"}>
                  {estimatedTracks} / {maxTracks} titres estimés · {planName}
                </Badge>
              </div>

              {loadingPlaylists ? (
                <div className="mt-6 flex items-center gap-3 rounded-lg border border-white/[0.06] p-6 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Chargement de la bibliothèque via l'API…
                </div>
              ) : playlists.length === 0 ? (
                <div className="mt-6 rounded-lg border border-dashed border-white/10 p-8 text-center text-sm text-muted-foreground">
                  Aucune playlist trouvée sur ce compte.
                </div>
              ) : (
                <>
                  <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Rechercher une playlist"
                        className="pl-9"
                      />
                    </div>
                    <Button
                      variant="secondary"
                      onClick={() =>
                        setSelected(new Set(filtered.map((playlist) => playlist.id)))
                      }
                    >
                      Tout sélectionner
                    </Button>
                    <Button variant="ghost" onClick={() => setSelected(new Set())}>
                      Tout désélectionner
                    </Button>
                  </div>

                  <div className="mt-4 max-h-[360px] space-y-2 overflow-y-auto pr-1">
                    {filtered.map((playlist) => {
                      const checked = selected.has(playlist.id);
                      return (
                        <label
                          key={playlist.id}
                          className={cn(
                            "flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors",
                            checked
                              ? "border-violet-500/40 bg-violet-500/[0.07]"
                              : "border-white/[0.06] bg-white/[0.01] hover:bg-white/[0.03]",
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggle(playlist.id)}
                            className="h-4 w-4 rounded border-white/20 bg-white/5 accent-violet-500"
                          />
                          <ListMusic className="h-4 w-4 shrink-0 text-muted-foreground" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{playlist.name}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {playlist.owner ? `${playlist.owner} · ` : ""}
                              {playlist.trackCount ?? "—"} titres
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </>
              )}

              <div className="mt-5 space-y-2">
                <Label htmlFor="playlistName">Nom de la playlist de destination</Label>
                <Input
                  id="playlistName"
                  value={playlistName}
                  onChange={(event) => setPlaylistName(event.target.value)}
                  placeholder="Ex. Mes favoris — MusicFlow"
                  maxLength={120}
                />
              </div>

              {overLimit && (
                <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/[0.07] px-3.5 py-2.5 text-sm text-amber-100/85">
                  <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  Votre plan {planName} est limité à {maxTracks} titres par transfert.
                  Réduisez la sélection ou passez au plan Pro.
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center justify-between gap-3">
        <Button
          variant="ghost"
          onClick={() => setStep((value) => Math.max(0, value - 1))}
          disabled={step === 0}
        >
          <ArrowLeft className="h-4 w-4" />
          Retour
        </Button>

        <div className="flex items-center gap-2">
          {step === 0 && (
            <Button
              onClick={() => setStep(1)}
              disabled={!source}
            >
              Continuer
              <ArrowRight className="h-4 w-4" />
            </Button>
          )}
          {step === 1 && (
            <Button onClick={() => setStep(2)} disabled={!target}>
              Continuer
              <ArrowRight className="h-4 w-4" />
            </Button>
          )}
          {step === 2 && (
            <Button
              onClick={analyse}
              disabled={
                submitting ||
                selected.size === 0 ||
                overLimit ||
                !source ||
                !target
              }
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Analyser les correspondances
            </Button>
          )}
        </div>
      </div>

      <p className="text-center text-xs text-muted-foreground">
        Étapes 4 et 5 (vérification des correspondances et suivi en direct) se
        poursuivent sur la page du transfert.
      </p>
    </div>
  );
}

function EmptyConnections() {
  return (
    <div className="mt-5 rounded-xl border border-dashed border-white/10 p-8 text-center">
      <p className="text-sm font-medium">Aucune source compatible connectée.</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Connectez une plateforme disposant d'une API officielle.
      </p>
      <Button asChild size="sm" className="mt-4">
        <a href="/connections">Gérer les plateformes</a>
      </Button>
    </div>
  );
}
