import Link from "next/link";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 text-center">
      <Logo />
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-violet-300">
          Erreur 404
        </p>
        <h1 className="mt-3 text-3xl font-bold">Page introuvable</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Cette page n'existe pas ou ne vous appartient pas.
        </p>
      </div>
      <div className="flex gap-2">
        <Button asChild variant="secondary">
          <Link href="/">Accueil</Link>
        </Button>
        <Button asChild>
          <Link href="/dashboard">Tableau de bord</Link>
        </Button>
      </div>
    </div>
  );
}
