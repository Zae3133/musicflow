import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { SettingsClient } from "@/components/settings-client";

export const metadata: Metadata = { title: "Paramètres" };

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-violet-300">
          Paramètres
        </p>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Votre compte</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Membre depuis le {formatDate(user.createdAt)}.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
        <span className="text-sm text-muted-foreground">Plan actuel</span>
        <Badge variant={user.plan === "PRO" ? "primary" : "muted"}>
          {user.plan === "PRO" ? "Pro" : "Free"}
        </Badge>
        {user.planRenewsAt && (
          <span className="text-xs text-muted-foreground">
            Renouvellement le {formatDate(user.planRenewsAt)}
          </span>
        )}
        <Link
          href="/billing"
          className="ml-auto text-xs text-violet-300 hover:underline"
        >
          Gérer l'abonnement
        </Link>
      </div>

      <SettingsClient
        user={{ name: user.name, email: user.email, plan: user.plan }}
      />
    </div>
  );
}
