import Link from "next/link";
import {
  ArrowRight,
  ArrowLeftRight,
  BrainCircuit,
  Check,
  ChevronRight,
  Database,
  Fingerprint,
  Gauge,
  Layers,
  Lock,
  Plug,
  RefreshCw,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { PlatformIcon } from "@/components/platform-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PLANS } from "@/lib/plans";
import { PLATFORMS } from "@/lib/platforms";

const FEATURES = [
  {
    icon: BrainCircuit,
    title: "Matching intelligent",
    description:
      "Titre, artiste, album, durée, version, remix, live et édition explicite : chaque correspondance est scorée et expliquée.",
  },
  {
    icon: RefreshCw,
    title: "Transferts fiables",
    description:
      "Un moteur par étapes (analyse, validation, exécution) avec reprise, suivi en temps réel et gestion fine des erreurs.",
  },
  {
    icon: ShieldCheck,
    title: "Sécurité de niveau production",
    description:
      "Tokens OAuth chiffrés en AES-256-GCM, sessions httpOnly, protection CSRF, rate limiting et validation stricte.",
  },
  {
    icon: Plug,
    title: "Connecteurs officiels",
    description:
      "Spotify, Deezer et SoundCloud via leurs API officielles. Les plateformes sans API publique sont clairement signalées.",
  },
  {
    icon: Gauge,
    title: "Contrôle total",
    description:
      "Visualisez les titres introuvables, corrigez les correspondances à la main et relancez uniquement ce qui a échoué.",
  },
  {
    icon: Lock,
    title: "RGPD par défaut",
    description:
      "Export complet de vos données et suppression définitive du compte en un clic. Aucun token exposé au frontend.",
  },
];

const STEPS = [
  {
    title: "Choisissez la source",
    description: "Connectez la plateforme d'où viennent vos playlists.",
  },
  {
    title: "Choisissez la destination",
    description: "Sélectionnez la plateforme qui doit les accueillir.",
  },
  {
    title: "Sélectionnez le contenu",
    description: "Playlists, albums ou titres : vous gardez la main.",
  },
  {
    title: "Vérifiez les correspondances",
    description: "Score de confiance, alternatives et correction manuelle.",
  },
  {
    title: "Lancez le transfert",
    description: "Progression en direct, résultat détaillé, reprise possible.",
  },
];

const STATUS_LABEL: Record<string, string> = {
  live: "Disponible",
  beta: "Bêta",
  "requires-approval": "Accès partenaire",
  "requires-setup": "Compte développeur",
  unsupported: "Non disponible",
};

const STATUS_VARIANT: Record<
  string,
  "success" | "primary" | "warning" | "muted" | "destructive"
> = {
  live: "success",
  beta: "primary",
  "requires-approval": "warning",
  "requires-setup": "warning",
  unsupported: "muted",
};

function TransferPreview() {
  return (
    <div className="relative mx-auto w-full max-w-md">
      <div className="absolute -inset-8 rounded-[2rem] bg-violet-600/20 blur-3xl" />
      <div className="relative glass-strong overflow-hidden rounded-2xl p-5 shadow-soft">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Flux de transfert
          </p>
          <Badge variant="primary">
            <Sparkles className="h-3 w-3" /> Matching
          </Badge>
        </div>

        <div className="mt-5 space-y-3">
          <div className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
            <PlatformIcon platform="spotify" />
            <div className="flex-1">
              <p className="text-sm font-medium">Playlist source</p>
              <p className="text-xs text-muted-foreground">Lue via l'API officielle</p>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
          </div>

          <div className="gradient-border p-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                <ScanSearch className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium">Analyse des correspondances</p>
                <p className="text-xs text-muted-foreground">
                  Score de confiance · versions · doublons
                </p>
              </div>
            </div>
            <div className="mt-3 space-y-2">
              {[72, 94, 58].map((width, index) => (
                <div key={index} className="flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-500 to-emerald-400 shimmer"
                      style={{ width: `${width}%` }}
                    />
                  </div>
                  <div className="h-3 w-10 rounded bg-white/[0.06]" />
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
            <PlatformIcon platform="deezer" />
            <div className="flex-1">
              <p className="text-sm font-medium">Playlist destination</p>
              <p className="text-xs text-muted-foreground">Créée automatiquement</p>
            </div>
            <Check className="h-4 w-4 text-emerald-400" />
          </div>
        </div>

        <div className="mt-5 flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs text-muted-foreground">
          <Lock className="h-3.5 w-3.5 text-emerald-400" />
          Tokens chiffrés, jamais exposés au navigateur
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[600px] grid-bg opacity-60" />

      <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-7 text-sm text-muted-foreground md:flex">
            <a href="#fonctionnalites" className="transition-colors hover:text-foreground">
              Fonctionnalités
            </a>
            <a href="#plateformes" className="transition-colors hover:text-foreground">
              Plateformes
            </a>
            <a href="#tarifs" className="transition-colors hover:text-foreground">
              Tarifs
            </a>
            <a href="#faq" className="transition-colors hover:text-foreground">
              FAQ
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link href="/login">Se connecter</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/register">
                Commencer
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        <section className="relative mx-auto grid w-full max-w-6xl items-center gap-14 px-4 pb-20 pt-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:pb-28 lg:pt-24">
          <div className="animate-fade-up">
            <Badge variant="primary" className="mb-6">
              <Sparkles className="h-3 w-3" />
              Moteur de correspondance v1
            </Badge>
            <h1 className="text-balance font-display text-4xl font-bold leading-[1.08] sm:text-5xl lg:text-6xl">
              Toute votre musique.
              <br />
              <span className="gradient-text">Toutes vos plateformes.</span>
            </h1>
            <p className="mt-6 max-w-xl text-balance text-base leading-relaxed text-muted-foreground sm:text-lg">
              MusicFlow transfère vos playlists et bibliothèques entre services
              de streaming. Matching intelligent, score de confiance, contrôle
              manuel : vous ne perdez rien en route.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link href="/register">
                  Créer un compte gratuit
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <a href="#plateformes">
                  Voir les plateformes
                  <ChevronRight className="h-4 w-4" />
                </a>
              </Button>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-400" /> Sans carte bancaire
              </span>
              <span className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-400" /> 3 transferts offerts
              </span>
              <span className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-400" /> API officielles
              </span>
            </div>
          </div>

          <div className="animate-fade-up animate-delay-200 lg:pl-4">
            <TransferPreview />
          </div>
        </section>

        <section className="border-y border-white/[0.06] bg-white/[0.015] py-6">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-3 px-4 text-sm text-muted-foreground sm:px-6">
            <span className="text-xs uppercase tracking-[0.18em]">Pensé pour</span>
            {PLATFORMS.slice(0, 6).map((platform) => (
              <span key={platform.id} className="flex items-center gap-2">
                <PlatformIcon platform={platform.id} size="sm" />
                {platform.name}
              </span>
            ))}
          </div>
        </section>

        <section
          id="fonctionnalites"
          className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 lg:py-28"
        >
          <div className="max-w-2xl">
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-violet-300">
              Fonctionnalités
            </p>
            <h2 className="mt-3 text-balance text-3xl font-bold sm:text-4xl">
              Un produit complet, pas une maquette.
            </h2>
            <p className="mt-4 text-muted-foreground">
              Chaque bouton agit. Chaque transfert est réel. Les limitations des
              API sont affichées, jamais simulées.
            </p>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <div
                key={feature.title}
                className="group rounded-xl border border-white/[0.07] bg-card/60 p-6 transition-colors hover:border-violet-500/25 hover:bg-card"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/10 text-violet-300 transition-colors group-hover:bg-violet-500/15">
                  <feature.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="relative overflow-hidden border-y border-white/[0.06] bg-white/[0.015] py-20 lg:py-28">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.2em] text-violet-300">
                  Parcours
                </p>
                <h2 className="mt-3 text-3xl font-bold sm:text-4xl">
                  Cinq étapes, zéro friction.
                </h2>
              </div>
              <p className="max-w-sm text-sm text-muted-foreground">
                De la connexion au résultat, une expérience guidée avec retour
                visuel immédiat.
              </p>
            </div>

            <div className="mt-12 grid gap-4 md:grid-cols-5">
              {STEPS.map((step, index) => (
                <div
                  key={step.title}
                  className="relative rounded-xl border border-white/[0.07] bg-background/60 p-5"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/15 text-sm font-semibold text-violet-300">
                    {index + 1}
                  </div>
                  <h3 className="mt-4 text-sm font-semibold leading-snug">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {step.description}
                  </p>
                  {index < STEPS.length - 1 && (
                    <ChevronRight className="absolute -right-3 top-1/2 hidden h-4 w-4 -translate-y-1/2 text-white/15 md:block" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          id="plateformes"
          className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 lg:py-28"
        >
          <div className="max-w-2xl">
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-violet-300">
              Plateformes
            </p>
            <h2 className="mt-3 text-3xl font-bold sm:text-4xl">
              Transparence totale sur les API.
            </h2>
            <p className="mt-4 text-muted-foreground">
              Nous utilisons les API officielles lorsqu'elles existent. Quand une
              plateforme ne permet pas le transfert, nous l'indiquons clairement.
            </p>
          </div>

          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {PLATFORMS.map((platform) => (
              <div
                key={platform.id}
                className="flex flex-col rounded-xl border border-white/[0.07] bg-card/50 p-4"
              >
                <div className="flex items-center gap-3">
                  <PlatformIcon platform={platform.id} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{platform.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {platform.tagline}
                    </p>
                  </div>
                </div>
                <div className="mt-3">
                  <Badge variant={STATUS_VARIANT[platform.status]}>
                    {STATUS_LABEL[platform.status]}
                  </Badge>
                </div>
                {platform.limitation && (
                  <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                    {platform.limitation}
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="mt-6 flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] p-4 text-sm text-amber-100/80">
            <Layers className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <p>
              Les plateformes marquées « non disponible » n'exposent pas d'API
              publique de transfert. Nous ne simulons jamais une connexion ou un
              transfert.
            </p>
          </div>
        </section>

        <section
          id="tarifs"
          className="border-y border-white/[0.06] bg-white/[0.015] py-20 lg:py-28"
        >
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-violet-300">
                Tarifs
              </p>
              <h2 className="mt-3 text-3xl font-bold sm:text-4xl">
                Commencez gratuitement.
              </h2>
              <p className="mt-4 text-muted-foreground">
                Passez au plan Pro quand vous en avez besoin. Sans engagement.
              </p>
            </div>

            <div className="mx-auto mt-12 grid max-w-4xl gap-4 md:grid-cols-2">
              {(["FREE", "PRO"] as const).map((planId) => {
                const plan = PLANS[planId];
                const highlighted = planId === "PRO";
                return (
                  <div
                    key={plan.id}
                    className={
                      highlighted
                        ? "relative rounded-2xl border border-violet-500/40 bg-gradient-to-b from-violet-500/[0.12] to-card p-7 shadow-glow"
                        : "relative rounded-2xl border border-white/[0.08] bg-card/60 p-7"
                    }
                  >
                    {highlighted && (
                      <Badge variant="primary" className="absolute right-5 top-5">
                        Recommandé
                      </Badge>
                    )}
                    <h3 className="text-lg font-semibold">{plan.name}</h3>
                    <p className="mt-2 flex items-baseline gap-1">
                      <span className="font-display text-4xl font-bold">
                        {plan.priceLabel}
                      </span>
                    </p>
                    <ul className="mt-6 space-y-2.5">
                      {plan.features.map((feature) => (
                        <li
                          key={feature}
                          className="flex items-start gap-2.5 text-sm text-muted-foreground"
                        >
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                          {feature}
                        </li>
                      ))}
                    </ul>
                    <Button
                      asChild
                      variant={highlighted ? "default" : "secondary"}
                      className="mt-7 w-full"
                    >
                      <Link href="/register">
                        {highlighted ? "Passer au Pro" : "Commencer gratuitement"}
                      </Link>
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                icon: Database,
                title: "Vos données restent les vôtres",
                text: "Export JSON complet et suppression définitive du compte, conformément au RGPD.",
              },
              {
                icon: Fingerprint,
                title: "Autorisations minimales",
                text: "Nous demandons uniquement les scopes nécessaires à la lecture et à l'écriture des playlists.",
              },
              {
                icon: Zap,
                title: "Suivi temps réel",
                text: "Server-Sent Events, reprise sur erreur et rapport détaillé par titre.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-white/[0.07] bg-card/50 p-6"
              >
                <item.icon className="h-5 w-5 text-violet-300" />
                <h3 className="mt-4 text-sm font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {item.text}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section
          id="faq"
          className="mx-auto w-full max-w-3xl px-4 pb-20 sm:px-6 lg:pb-28"
        >
          <h2 className="text-center text-3xl font-bold sm:text-4xl">Questions fréquentes</h2>
          <div className="mt-10 space-y-3">
            {[
              {
                q: "Quelles plateformes sont réellement supportées ?",
                a: "Spotify, Deezer, SoundCloud et Apple Music sont intégrés via leurs API officielles (MusicKit pour Apple). TIDAL est implémenté mais nécessite une approbation développeur. Qobuz nécessite un accès partenaire. YouTube Music et Amazon Music ne proposent pas d'API publique : ils sont explicitement marqués comme indisponibles.",
              },
              {
                q: "Comment fonctionne le score de confiance ?",
                a: "Chaque candidat est comparé sur le titre, l'artiste, l'album, la durée et les tags de version (remix, live, acoustique, explicite…). Un score de 0 à 100 est calculé, avec un seuil d'acceptation automatique et une zone de revue manuelle.",
              },
              {
                q: "Mes tokens sont-ils stockés en sécurité ?",
                a: "Les tokens OAuth sont chiffrés au repos en AES-256-GCM, les sessions utilisent des cookies httpOnly signés, et aucun secret n'est exposé au frontend.",
              },
              {
                q: "Que se passe-t-il si un titre est introuvable ?",
                a: "Il apparaît dans la revue avec les alternatives éventuelles. Vous pouvez accepter une autre version, rechercher manuellement ou exclure le titre. Le transfert reste partiel et rejouable.",
              },
            ].map((item) => (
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
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6">
          <div className="relative overflow-hidden rounded-2xl border border-violet-500/25 bg-gradient-to-br from-violet-600/20 via-card to-emerald-500/[0.08] px-6 py-14 text-center sm:px-12">
            <div className="pointer-events-none absolute inset-0 grid-bg opacity-40" />
            <h2 className="relative text-balance text-3xl font-bold sm:text-4xl">
              Votre musique vous suit.
            </h2>
            <p className="relative mx-auto mt-4 max-w-xl text-muted-foreground">
              Créez votre compte, connectez vos plateformes et lancez votre premier
              transfert en quelques minutes.
            </p>
            <Button asChild size="lg" className="relative mt-8">
              <Link href="/register">
                Démarrer gratuitement
                <ArrowLeftRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.06] py-10">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-6 px-4 sm:flex-row sm:px-6">
          <div className="flex flex-col items-center gap-3 sm:items-start">
            <Logo />
            <p className="text-xs text-muted-foreground">
              © {new Date().getFullYear()} MusicFlow. Transfert musical universel.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-6 text-xs text-muted-foreground">
            <Link href="/help" className="hover:text-foreground">
              Centre d'aide
            </Link>
            <Link href="/login" className="hover:text-foreground">
              Connexion
            </Link>
            <Link href="/register" className="hover:text-foreground">
              Inscription
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
