import type { Metadata } from "next";
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { stripeConfig } from "@/lib/stripe";
import { formatDate } from "@/lib/utils";
import { BillingActions } from "@/components/billing-actions";

export const metadata: Metadata = { title: "Abonnement" };

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; canceled?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) return null;
  const { success, canceled } = await searchParams;
  const config = stripeConfig();

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-violet-300">
          Abonnement
        </p>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Votre plan</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Paiements sécurisés par Stripe. Passez au Pro pour des transferts
          illimités dans les limites techniques des API.
        </p>
      </div>

      {success && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          <CheckCircle2 className="h-4 w-4" />
          Paiement confirmé. Votre plan sera mis à jour dès la réception du webhook
          Stripe.
        </div>
      )}
      {canceled && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <XCircle className="h-4 w-4" />
          Paiement annulé. Aucun montant n'a été débité.
        </div>
      )}

      {!config.configured && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/25 bg-amber-500/[0.07] p-4 text-sm text-amber-100/85">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <div>
            <p className="font-medium">Stripe n'est pas encore configuré.</p>
            <p className="mt-1 text-xs">
              Renseignez <code>STRIPE_SECRET_KEY</code>,{" "}
              <code>STRIPE_PRO_PRICE_ID</code> et{" "}
              <code>STRIPE_WEBHOOK_SECRET</code>, puis redémarrez le serveur. Le
              bouton d'abonnement restera désactivé tant que la configuration est
              incomplète — aucun faux paiement n'est simulé.
            </p>
          </div>
        </div>
      )}

      <BillingActions
        plan={user.plan}
        configured={config.configured}
        priceConfigured={Boolean(config.priceId)}
        renewsAt={user.planRenewsAt ? formatDate(user.planRenewsAt) : null}
      />

      <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-5 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">Facturation et résiliation</p>
        <p className="mt-2 text-xs leading-relaxed">
          Les abonnements sont gérés par Stripe. Depuis le portail de facturation,
          vous pouvez mettre à jour votre moyen de paiement, télécharger vos
          factures ou résilier à tout moment. À la résiliation, le plan repasse en
          Free à la fin de la période payée.
        </p>
      </div>
    </div>
  );
}
