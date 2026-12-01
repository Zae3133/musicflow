"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CheckCheck,
  CircleSlash,
  Clock,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { PlatformIcon } from "@/components/platform-icon";
import { TransferStatusBadge } from "@/components/status-badge";
import { cn, formatDuration } from "@/lib/utils";

export interface TransferItemView {
  id: string;
  position: number;
  sourceTitle: string;
  sourceArtist: string;
  sourceAlbum: string | null;
  sourceDuration: number | null;
  status: string;
  matchId: string | null;
  matchTitle: string | null;
  matchArtist: string | null;
  matchAlbum: string | null;
  matchDuration: number | null;
  confidence: number | null;
  error: string | null;
  manual: boolean;
}

export interface TransferView {
  id: string;
  sourcePlatform: string;
  targetPlatform: string;
  status: string;
  totalItems: number;
  completedItems: number;
  failedItems: number;
  skippedItems: number;
  targetPlaylistId: string | null;
  targetPlaylistName: string | null;
  error: string | null;
  createdAt: string;
  finishedAt: string | null;
  items: TransferItemView[];
}

interface Candidate {
  id: string;
  title: string;
  artist: string;
  album?: string;
  duration?: number;
}

type Filter = "all" | "MATCHED" | "REVIEW" | "PROBLEM";

function confidenceBadge(value: number | null) {
  if (value === null) return <Badge variant="muted">—</Badge>;
  if (value >= 75)
    return <Badge variant="success">{value}%</Badge>;
  if (value >= 55) return <Badge variant="warning">{value}%</Badge>;
  return <Badge variant="destructive">{value}%</Badge>;
}

function isActive(status: string) {
  return ["PENDING", "MATCHING", "TRANSFERRING"].includes(status);
}

export function TransferDetail({
  initialTransfer,
}: {
  initialTransfer: TransferView;
}) {
  const [transfer, setTransfer] = useState<TransferView>(initialTransfer);
  const [filter, setFilter] = useState<Filter>("all");
  const [executing, setExecuting] = useState(false);
  const [resuming, setResuming] = useState(false);
  const [searchFor, setSearchFor] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [searching, setSearching] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(`/api/transfers/${transfer.id}`, {
        cache: "no-store",
      });
      if (!response.ok) return;
      const data = await response.json();
      setTransfer(data.transfer);
    } catch {
      /* transient */
    }
  }, [transfer.id]);

  useEffect(() => {
    if (!isActive(transfer.status)) return;
    const timer = setInterval(refresh, 1500);
    return () => clearInterval(timer);
  }, [transfer.status, refresh]);

  const counts = useMemo(() => {
    const result = {
      matched: 0,
      review: 0,
      notFound: 0,
      failed: 0,
      transferred: 0,
      pending: 0,
    };
    for (const item of transfer.items) {
      if (item.status === "MATCHED") result.matched += 1;
      else if (item.status === "NEEDS_REVIEW") result.review += 1;
      else if (item.status === "NOT_FOUND") result.notFound += 1;
      else if (item.status === "FAILED") result.failed += 1;
      else if (item.status === "TRANSFERRED") result.transferred += 1;
      else if (item.status === "PENDING") result.pending += 1;
    }
    return result;
  }, [transfer.items]);

  const processed = transfer.items.filter(
    (item) => item.status !== "PENDING",
  ).length;
  const acceptedCount = counts.matched;

  const filteredItems = useMemo(() => {
    switch (filter) {
      case "MATCHED":
        return transfer.items.filter((item) =>
          ["MATCHED", "TRANSFERRED"].includes(item.status),
        );
      case "REVIEW":
        return transfer.items.filter((item) => item.status === "NEEDS_REVIEW");
      case "PROBLEM":
        return transfer.items.filter((item) =>
          ["NOT_FOUND", "FAILED"].includes(item.status),
        );
      default:
        return transfer.items;
    }
  }, [transfer.items, filter]);

  async function patchItem(
    itemId: string,
    payload: {
      matchId: string | null;
      matchTitle: string | null;
      matchArtist?: string | null;
      matchAlbum?: string | null;
      matchDuration?: number | null;
      confidence?: number;
    },
  ) {
    const response = await fetch(
      `/api/transfers/${transfer.id}/items/${itemId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );
    const data = await response.json();
    if (!response.ok) {
      toast.error(data?.error ?? "Mise à jour impossible.");
      return;
    }
    setTransfer((current) => ({
      ...current,
      completedItems: data.transfer.completedItems,
      failedItems: data.transfer.failedItems,
      items: current.items.map((item) =>
        item.id === itemId
          ? payload.matchId
            ? {
                ...item,
                status: "MATCHED",
                manual: true,
                matchId: payload.matchId,
                matchTitle: payload.matchTitle,
                matchArtist: payload.matchArtist ?? item.matchArtist,
                matchAlbum: payload.matchAlbum ?? null,
                matchDuration: payload.matchDuration ?? null,
                confidence: payload.confidence ?? 100,
                error: null,
              }
            : {
                ...item,
                status: "NOT_FOUND",
                manual: true,
                matchId: null,
                matchTitle: null,
                matchArtist: null,
                matchAlbum: null,
                matchDuration: null,
                confidence: 0,
                error: "Correspondance rejetée manuellement.",
              }
          : item,
      ),
    }));
    toast.success(payload.matchId ? "Correspondance validée." : "Titre exclu.");
  }

  async function runSearch(query: string) {
    setSearching(true);
    try {
      const response = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform: transfer.targetPlatform,
          query,
          limit: 8,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        toast.error(data?.error ?? "Recherche impossible.");
        setCandidates([]);
        return;
      }
      setCandidates(data.candidates ?? []);
    } catch {
      toast.error("Erreur réseau pendant la recherche.");
    } finally {
      setSearching(false);
    }
  }

  async function resumeMatching() {
    setResuming(true);
    try {
      const response = await fetch(`/api/transfers/${transfer.id}/match`, {
        method: "POST",
      });
      if (!response.ok) {
        const data = await response.json();
        toast.error(data?.error ?? "Reprise impossible.");
        return;
      }
      toast.success("Analyse relancée.");
      await refresh();
    } finally {
      setResuming(false);
    }
  }

  async function execute() {
    setExecuting(true);
    setTransfer((current) => ({ ...current, status: "TRANSFERRING" }));
    try {
      const response = await fetch(`/api/transfers/${transfer.id}/execute`, {
        method: "POST",
      });
      const data = await response.json();
      if (!response.ok) {
        toast.error(data?.error ?? "Transfert impossible.");
        await refresh();
        return;
      }
      toast.success("Transfert terminé.");
      await refresh();
    } catch {
      toast.error("Erreur réseau pendant le transfert.");
      await refresh();
    } finally {
      setExecuting(false);
    }
  }

  const progress =
    transfer.totalItems === 0
      ? 0
      : Math.round((processed / transfer.totalItems) * 100);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="flex items-start gap-3">
          <div className="flex items-center">
            <PlatformIcon platform={transfer.sourcePlatform} size="md" />
            <ArrowRight className="mx-1.5 h-4 w-4 text-muted-foreground" />
            <PlatformIcon platform={transfer.targetPlatform} size="md" />
          </div>
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">
              {transfer.targetPlaylistName ?? "Transfert"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {transfer.totalItems} titres · {acceptedCount} validés ·{" "}
              {counts.transferred} transférés
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <TransferStatusBadge status={transfer.status} />
          <Button asChild variant="ghost" size="sm">
            <Link href="/transfers">Retour</Link>
          </Button>
        </div>
      </div>

      {transfer.error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          {transfer.error}
        </div>
      )}

      {(transfer.status === "MATCHING" || transfer.status === "PENDING") && (
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                <span className="absolute inset-0 animate-pulse-ring rounded-xl bg-violet-500/20" />
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium">
                  Analyse des correspondances en cours…
                </p>
                <p className="text-xs text-muted-foreground">
                  {processed}/{transfer.totalItems} titres comparés sur{" "}
                  {transfer.targetPlatform}
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={resumeMatching}
                disabled={resuming}
              >
                {resuming ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Relancer
              </Button>
            </div>
            <Progress value={progress} className="mt-4" />
          </CardContent>
        </Card>
      )}

      {transfer.status === "TRANSFERRING" && (
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <Loader2 className="h-5 w-5 animate-spin text-violet-300" />
              <div className="flex-1">
                <p className="text-sm font-medium">Transfert en cours…</p>
                <p className="text-xs text-muted-foreground">
                  Création de la playlist et ajout des titres sur{" "}
                  {transfer.targetPlatform}
                </p>
              </div>
            </div>
            <Progress
              value={
                transfer.totalItems === 0
                  ? 0
                  : ((counts.transferred + counts.failed) /
                      Math.max(1, acceptedCount)) *
                    100
              }
              className="mt-4"
            />
          </CardContent>
        </Card>
      )}

      {["COMPLETED", "PARTIAL", "FAILED", "CANCELLED"].includes(
        transfer.status,
      ) && (
        <Card
          className={cn(
            transfer.status === "COMPLETED"
              ? "border-emerald-500/25 bg-emerald-500/[0.05]"
              : "border-amber-500/25 bg-amber-500/[0.05]",
          )}
        >
          <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="flex items-center gap-2 text-sm font-semibold">
                {transfer.status === "COMPLETED" ? (
                  <CheckCheck className="h-4 w-4 text-emerald-400" />
                ) : (
                  <TriangleAlert className="h-4 w-4 text-amber-400" />
                )}
                {transfer.status === "COMPLETED"
                  ? "Transfert terminé avec succès"
                  : transfer.status === "PARTIAL"
                    ? "Transfert partiellement réussi"
                    : transfer.status === "CANCELLED"
                      ? "Transfert annulé"
                      : "Transfert échoué"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {counts.transferred} transférés · {counts.failed} échecs ·{" "}
                {counts.notFound} introuvables
              </p>
            </div>
            <div className="flex gap-2">
              <Button asChild variant="secondary" size="sm">
                <Link href="/transfers">Historique</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/transfer">
                  Nouveau transfert
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {transfer.status === "REVIEW" && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Correspondances auto</p>
                <p className="mt-1 font-display text-2xl font-bold text-emerald-300">
                  {counts.matched}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">À vérifier</p>
                <p className="mt-1 font-display text-2xl font-bold text-amber-300">
                  {counts.review}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Introuvables</p>
                <p className="mt-1 font-display text-2xl font-bold text-red-300">
                  {counts.notFound + counts.failed}
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="flex flex-col justify-between gap-3 rounded-xl border border-violet-500/25 bg-violet-500/[0.07] p-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-medium text-violet-100">
                Vérifiez les correspondances avant de transférer.
              </p>
              <p className="text-xs text-violet-100/70">
                {acceptedCount} titre(s) validé(s) seront ajoutés à la playlist de
                destination.
              </p>
            </div>
            <Button onClick={execute} disabled={executing || acceptedCount === 0}>
              {executing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              Lancer le transfert ({acceptedCount})
            </Button>
          </div>
        </>
      )}

      {(transfer.status === "REVIEW" ||
        transfer.status === "TRANSFERRING" ||
        ["COMPLETED", "PARTIAL", "FAILED"].includes(transfer.status)) && (
        <Card>
          <CardHeader className="flex-col gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-sm">Détail des titres</CardTitle>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "all", label: `Tous (${transfer.items.length})` },
                  { id: "MATCHED", label: `Validés (${counts.matched + counts.transferred})` },
                  { id: "REVIEW", label: `À vérifier (${counts.review})` },
                  { id: "PROBLEM", label: `Problèmes (${counts.notFound + counts.failed})` },
                ] as Array<{ id: Filter; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-[11px] transition-colors",
                    filter === tab.id
                      ? "border-violet-500/40 bg-violet-500/15 text-violet-100"
                      : "border-white/[0.07] text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-white/[0.06]">
              {filteredItems.map((item) => (
                <li key={item.id} className="py-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {item.sourceTitle}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {item.sourceArtist}
                        {item.sourceAlbum ? ` · ${item.sourceAlbum}` : ""} ·{" "}
                        {formatDuration(item.sourceDuration)}
                      </p>
                    </div>

                    <ArrowRight className="hidden h-4 w-4 shrink-0 text-muted-foreground sm:block" />

                    <div className="min-w-0 flex-1">
                      {item.matchTitle ? (
                        <>
                          <p className="truncate text-sm">
                            {item.matchTitle}
                            {item.manual && (
                              <span className="ml-2 text-[10px] uppercase tracking-wide text-violet-300">
                                manuel
                              </span>
                            )}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {item.matchArtist ?? "—"}
                            {item.matchAlbum ? ` · ${item.matchAlbum}` : ""} ·{" "}
                            {formatDuration(item.matchDuration)}
                          </p>
                        </>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          {item.error ?? "Aucune correspondance"}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {confidenceBadge(item.confidence)}
                      {["MATCHED", "TRANSFERRED"].includes(item.status) && (
                        <Check className="h-4 w-4 text-emerald-400" />
                      )}
                      {item.status === "NEEDS_REVIEW" && (
                        <Clock className="h-4 w-4 text-amber-400" />
                      )}
                      {["NOT_FOUND", "FAILED"].includes(item.status) && (
                        <CircleSlash className="h-4 w-4 text-red-400" />
                      )}
                      {transfer.status === "REVIEW" && (
                        <div className="flex items-center gap-1">
                          {item.status === "NEEDS_REVIEW" && item.matchId && (
                            <Button
                              size="sm"
                              variant="success"
                              onClick={() =>
                                patchItem(item.id, {
                                  matchId: item.matchId,
                                  matchTitle: item.matchTitle,
                                  matchArtist: item.matchArtist,
                                  matchAlbum: item.matchAlbum,
                                  matchDuration: item.matchDuration,
                                  confidence: item.confidence ?? 100,
                                })
                              }
                            >
                              Accepter
                            </Button>
                          )}
                          {item.status === "NEEDS_REVIEW" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                patchItem(item.id, {
                                  matchId: null,
                                  matchTitle: null,
                                })
                              }
                            >
                              Exclure
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              const opening = searchFor !== item.id;
                              setSearchFor(opening ? item.id : null);
                              if (opening) {
                                const initialQuery = `${item.sourceTitle} ${item.sourceArtist}`;
                                setSearchQuery(initialQuery);
                                setCandidates([]);
                                void runSearch(initialQuery);
                              }
                            }}
                          >
                            <Search className="h-3.5 w-3.5" />
                            Changer
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>

                  {searchFor === item.id && transfer.status === "REVIEW" && (
                    <div className="mt-3 rounded-lg border border-white/[0.08] bg-white/[0.02] p-3">
                      <div className="flex gap-2">
                        <Input
                          value={searchQuery}
                          onChange={(event) => setSearchQuery(event.target.value)}
                          placeholder="Rechercher sur la plateforme cible"
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              void runSearch(searchQuery);
                            }
                          }}
                        />
                        <Button
                          onClick={() => runSearch(searchQuery)}
                          disabled={searching || searchQuery.trim().length === 0}
                        >
                          {searching ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Search className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                      <div className="mt-2 max-h-56 space-y-1 overflow-y-auto">
                        {candidates.map((candidate) => (
                          <button
                            key={candidate.id}
                            onClick={() => {
                              void patchItem(item.id, {
                                matchId: candidate.id,
                                matchTitle: candidate.title,
                                matchArtist: candidate.artist,
                                matchAlbum: candidate.album ?? null,
                                matchDuration: candidate.duration ?? null,
                                confidence: 100,
                              });
                              setSearchFor(null);
                            }}
                            className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm transition-colors hover:bg-white/[0.05]"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate">{candidate.title}</p>
                              <p className="truncate text-xs text-muted-foreground">
                                {candidate.artist}
                                {candidate.album ? ` · ${candidate.album}` : ""}
                              </p>
                            </div>
                            <span className="text-xs text-muted-foreground">
                              {formatDuration(candidate.duration)}
                            </span>
                          </button>
                        ))}
                        {!searching && candidates.length === 0 && (
                          <p className="px-2 py-3 text-xs text-muted-foreground">
                            Lancez une recherche pour voir des alternatives.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {filteredItems.length === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Aucun titre dans ce filtre.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {transfer.status === "REVIEW" && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
          <p className="text-xs text-muted-foreground">
            Astuce : utilisez « Changer » pour rechercher un titre manuellement si le
            score est faible.
          </p>
          <Button
            onClick={execute}
            disabled={executing || acceptedCount === 0}
            size="sm"
          >
            {executing && <Loader2 className="h-4 w-4 animate-spin" />}
            Transférer {acceptedCount} titre{acceptedCount > 1 ? "s" : ""}
          </Button>
        </div>
      )}
    </div>
  );
}
