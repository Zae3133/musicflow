export type PlanId = "FREE" | "PRO";

export interface PlanLimits {
  id: PlanId;
  name: string;
  priceLabel: string;
  monthlyTransfers: number | null;
  maxTracksPerTransfer: number;
  historyDays: number | null;
  syncPlaylists: boolean;
  bulkTransfer: boolean;
  features: string[];
}

export const PLANS: Record<PlanId, PlanLimits> = {
  FREE: {
    id: "FREE",
    name: "Free",
    priceLabel: "0 €",
    monthlyTransfers: 3,
    maxTracksPerTransfer: 100,
    historyDays: 30,
    syncPlaylists: false,
    bulkTransfer: false,
    features: [
      "3 transferts par mois",
      "Jusqu'à 100 titres par transfert",
      "Correspondances intelligentes",
      "Historique sur 30 jours",
    ],
  },
  PRO: {
    id: "PRO",
    name: "Pro",
    priceLabel: "9,99 € / mois",
    monthlyTransfers: null,
    maxTracksPerTransfer: 5000,
    historyDays: null,
    syncPlaylists: true,
    bulkTransfer: true,
    features: [
      "Transferts illimités (limites des API)",
      "Jusqu'à 5 000 titres par transfert",
      "Transferts en masse",
      "Synchronisation de playlists",
      "Historique complet",
      "Support prioritaire",
    ],
  },
};

export function planFor(plan: string | null | undefined): PlanLimits {
  return plan === "PRO" ? PLANS.PRO : PLANS.FREE;
}
