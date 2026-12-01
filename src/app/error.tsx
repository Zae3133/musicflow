"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-xs font-medium uppercase tracking-[0.2em] text-violet-300">
        Erreur
      </p>
      <h1 className="text-2xl font-bold">Une erreur est survenue</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        L'opération n'a pas pu aboutir. Vous pouvez réessayer ; si le problème
        persiste, consultez le centre d'aide.
      </p>
      <Button onClick={reset}>Réessayer</Button>
    </div>
  );
}
