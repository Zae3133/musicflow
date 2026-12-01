"use client";

import { useState } from "react";
import { Check, ExternalLink, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { PLANS } from "@/lib/plans";

export function BillingActions({
  plan,
  configured,
  priceConfigured,
  renewsAt,
}: {
  plan: "FREE" | "PRO";
  configured: boolean;
  priceConfigured: boolean;
  renewsAt: string | null;
}) {
  const [loading, setLoading] = useState<"checkout" | "portal" | null>(null);
  const ready = configured && priceConfigured;

  async function startCheckout() {
    setLoading("checkout");
    try {
      const response = await fetch("/api/billing/checkout", { method: "POST" });
      const data = await response.json();
      if (!response.ok || !data.url) {
        toast.error(data?.error ?? "Impossible de démarrer le paiement.");
        return;
      }
      window.location.href = data.url;
    } catch {
      toast.error("Erreur réseau.");
    } finally {
      setLoading(null);
    }
  }

  async function openPortal() {
    setLoading("portal");
    try {
      const response = await fetch("/api/billing/portal", { method: "POST" });
      const data = await response.json();
      if (!response.ok || !data.url) {
        toast.error(data?.error ?? "Impossible d'ouvrir le portail.");
        return;
      }
      window.location.href = data.url;
    } catch {
      toast.error("Erreur réseau.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {(["FREE", "PRO"] as const).map((planId) => {
        const entry = PLANS[planId];
        const current = plan === planId;
        const highlighted = planId === "PRO";
        return (
          <div
            key={planId}
            className={cn(
              "relative flex flex-col rounded-2xl border p-6",
              highlighted
                ? "border-violet-500/40 bg-gradient-to-b from-violet-500/[0.12] to-card"
                : "border-white/[0.08] bg-card/60",
            )}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">{entry.name}</h2>
              {current && <Badge variant="primary">Plan actuel</Badge>}
            </div>
            <p className="mt-2 font-display text-3xl font-bold">{entry.priceLabel}</p>
            <ul className="mt-5 flex-1 space-y-2.5">
              {entry.features.map((feature) => (
                <li
                  key={feature}
                  className="flex items-start gap-2.5 text-sm text-muted-foreground"
                >
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  {feature}
                </li>
              ))}
            </ul>

            <div className="mt-6">
              {planId === "FREE" ? (
                <Button variant="secondary" className="w-full" disabled>
                  {current ? "Plan actuel" : "Inclus"}
                </Button>
              ) : current ? (
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={openPortal}
                  disabled={loading !== null}
                >
                  {loading === "portal" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ExternalLink className="h-4 w-4" />
                  )}
                  Gérer mon abonnement
                </Button>
              ) : (
                <Button
                  className="w-full"
                  onClick={startCheckout}
                  disabled={!ready || loading !== null}
                >
                  {loading === "checkout" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  Passer au Pro
                </Button>
              )}
            </div>
            {planId === "PRO" && renewsAt && current && (
              <p className="mt-3 text-center text-xs text-muted-foreground">
                Prochain renouvellement : {renewsAt}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
