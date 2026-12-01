import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, BookOpen, ChevronRight, KeyRound, LifeBuoy } from "lucide-react";
import { PLATFORMS } from "@/lib/platforms";
import { getAppUrl } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { PlatformIcon } from "@/components/platform-icon";

export const metadata: Metadata = { title: "Centre d'aide" };

const FAQ = [
  {
    q: "Comment fonctionne un transfert ?",
    a: "MusicFlow lit la ou les playlists sélectionnées sur la plateforme source via l'API, déduplique les titres, puis recherche chaque morceau sur la plateforme de destination. Chaque candidat reçoit un score de confiance. Les correspondances sûres sont acceptées automatiquement, les incertaines passent en revue manuelle. Vous lancez ensuite l'écriture réelle de la playlist de destination.",
  },
  {
    q: "Que signifie le score de confiance ?",
    a: "Le score (0–100) combine la similarité du titre (48 %), de l'artiste (26 %), de l'album (10 %), de la durée (10 %) et des tags de version (6 %). Un ISRC identique force un score proche de 100. Une différence explicite/censuré applique une pénalité. Au-dessus de 75 : accepté ; entre 55 et 74 : revue ; en dessous : introuvable.",
  },
  {
    q: "Pourquoi certaines plateformes sont indisponibles ?",
    a: "YouTube Music et Amazon Music ne proposent pas d'API publique permettant de lire ou de créer des playlists. Qobuz nécessite un accès partenaire et TIDAL une approbation. Apple Music fonctionne via MusicKit avec une clé développeur : la connexion se fait dans le navigateur. MusicFlow ne simule jamais ces connexions : le statut réel est affiché et aucune opération factice n'est exécutée.",
  },
  {
    q: "Que se passe-t-il en cas de dépassement des limites d'API ?",
    a: "Les appels sont encadrés par un rate limiter et un délai d'expiration. En cas d'erreur 429 ou 5xx, le titre concerné est marqué en échec avec le message du fournisseur. Le transfert peut être partiel et vous pouvez relancer l'analyse.",
  },
  {
    q: "Comment sont protégés mes tokens ?",
    a: "Les tokens OAuth sont chiffrés au repos avec AES-256-GCM via un secret serveur (TOKEN_ENCRYPTION_KEY). Ils ne sont jamais renvoyés au navigateur. Les sessions sont des JWT signés HS256 stockés dans un cookie httpOnly, SameSite=Lax.",
  },
  {
    q: "Comment supprimer mes données ?",
    a: "Dans Paramètres, vous pouvez exporter l'intégralité de vos données en JSON ou supprimer définitivement votre compte. La suppression retire le compte, les connexions OAuth, les caches de bibliothèque et l'historique des transferts.",
  },
];

export default function HelpPage() {
  const appUrl = getAppUrl();

  return (
    <div className="space-y-10">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-violet-300">
          Centre d'aide
        </p>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
          Tout comprendre sur MusicFlow
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          Fonctionnement du moteur de correspondance, configuration des API et
          limites réelles des plateformes.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          {
            icon: BookOpen,
            title: "Démarrage",
            text: "Connectez au moins deux plateformes, sélectionnez une playlist, analysez puis transférez.",
            href: "/connections",
            cta: "Connecter une plateforme",
          },
          {
            icon: KeyRound,
            title: "Configuration",
            text: "Chaque connecteur lit ses identifiants depuis les variables d'environnement du serveur.",
            href: "#configuration",
            cta: "Voir les variables",
          },
          {
            icon: LifeBuoy,
            title: "Support",
            text: "Un problème bloquant ? Consultez les limitations ou contactez l'équipe.",
            href: "mailto:support@musicflow.local",
            cta: "Contacter",
          },
        ].map((item) => (
          <div
            key={item.title}
            className="rounded-xl border border-white/[0.07] bg-card/50 p-5"
          >
            <item.icon className="h-5 w-5 text-violet-300" />
            <h2 className="mt-3 text-sm font-semibold">{item.title}</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              {item.text}
            </p>
            <Link
              href={item.href}
              className="mt-3 inline-flex items-center gap-1 text-xs text-violet-300 hover:underline"
            >
              {item.cta}
              <ChevronRight className="h-3 w-3" />
            </Link>
          </div>
        ))}
      </div>

      <section id="configuration" className="space-y-3">
        <h2 className="text-lg font-semibold">Configuration des connecteurs</h2>
        <p className="text-sm text-muted-foreground">
          Ajoutez l'URL de redirection suivante dans le tableau de bord développeur
          de chaque plateforme :
        </p>
        <div className="overflow-hidden rounded-xl border border-white/[0.07]">
          <table className="w-full text-left text-xs">
            <thead className="bg-white/[0.03] text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Plateforme</th>
                <th className="px-4 py-3 font-medium">Statut</th>
                <th className="hidden px-4 py-3 font-medium md:table-cell">
                  Variables d'environnement
                </th>
                <th className="hidden px-4 py-3 font-medium lg:table-cell">
                  Redirect URI
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {PLATFORMS.map((platform) => (
                <tr key={platform.id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <PlatformIcon platform={platform.id} size="sm" />
                      <span className="font-medium">{platform.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        platform.status === "live"
                          ? "success"
                          : platform.status === "unsupported"
                            ? "muted"
                            : "warning"
                      }
                    >
                      {platform.status === "live"
                        ? "Disponible"
                        : platform.status === "unsupported"
                          ? "Non disponible"
                          : "Accès requis"}
                    </Badge>
                  </td>
                  <td className="hidden px-4 py-3 text-muted-foreground md:table-cell">
                    {platform.id === "spotify" && "SPOTIFY_CLIENT_ID / SECRET"}
                    {platform.id === "deezer" && "DEEZER_CLIENT_ID / SECRET"}
                    {platform.id === "soundcloud" && "SOUNDCLOUD_CLIENT_ID / SECRET"}
                    {platform.id === "tidal" && "TIDAL_CLIENT_ID / SECRET"}
                    {platform.id === "apple-music" && "APPLE_MUSIC_* (MusicKit)"}
                    {platform.id === "qobuz" && "QOBUZ_APP_ID / SECRET"}
                    {["youtube-music", "amazon-music"].includes(platform.id) &&
                      "—"}
                  </td>
                  <td className="hidden px-4 py-3 font-mono text-[10px] text-muted-foreground lg:table-cell">
                    {platform.capabilities.oauth
                      ? `${appUrl}/api/connections/${platform.id}/callback`
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-4 text-xs text-amber-100/80">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <span>
            Faites tourner les identifiants SoundCloud fournis dans le fichier de
            bureau avant toute mise en production : ils doivent être considérés
            comme compromis. Stockez tous les secrets uniquement côté serveur.
          </span>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Questions fréquentes</h2>
        {FAQ.map((item) => (
          <details
            key={item.q}
            className="group rounded-xl border border-white/[0.07] bg-card/50 px-5 py-4"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium">
              {item.q}
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {item.a}
            </p>
          </details>
        ))}
      </section>
    </div>
  );
}
