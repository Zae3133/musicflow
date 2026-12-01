import Link from "next/link";
import { ArrowLeft, Check, Lock, Sparkles } from "lucide-react";
import { Logo } from "@/components/logo";

export function AuthShell({
  title,
  subtitle,
  footer,
  children,
}: {
  title: string;
  subtitle: string;
  footer: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="relative min-h-screen lg:grid lg:grid-cols-2">
      <div className="pointer-events-none absolute inset-0 grid-bg opacity-30" />

      <aside className="relative hidden flex-col justify-between border-r border-white/[0.06] bg-white/[0.015] p-10 lg:flex">
        <div className="flex items-center justify-between">
          <Link href="/">
            <Logo />
          </Link>
          <Link
            href="/"
            className="flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Accueil
          </Link>
        </div>

        <div className="max-w-md">
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/25 bg-violet-500/10 px-3 py-1 text-xs text-violet-200">
            <Sparkles className="h-3 w-3" />
            Transfert musical universel
          </div>
          <h2 className="mt-6 text-balance font-display text-3xl font-bold leading-tight">
            Vos playlists ne devraient jamais être prisonnières d'une plateforme.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            MusicFlow connecte vos services via leurs API officielles, analyse les
            correspondances et vous laisse valider chaque titre incertain.
          </p>
          <ul className="mt-8 space-y-3">
            {[
              "Matching intelligent avec score de confiance",
              "Tokens OAuth chiffrés en AES-256-GCM",
              "Correction manuelle et reprise des transferts",
            ].map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm">
                <span className="mt-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/15">
                  <Check className="h-3 w-3 text-emerald-400" />
                </span>
                <span className="text-muted-foreground">{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Lock className="h-3.5 w-3.5 text-emerald-400" />
          Conforme RGPD · Export et suppression du compte
        </div>
      </aside>

      <main className="relative flex min-h-screen items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm animate-fade-up">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <Link href="/">
              <Logo />
            </Link>
            <Link
              href="/"
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              Accueil
            </Link>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <div className="mt-8 text-center text-sm text-muted-foreground">
            {footer}
          </div>
        </div>
      </main>
    </div>
  );
}
