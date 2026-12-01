"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plug } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type MusicKitInstance = {
  authorize(): Promise<string>;
};

type MusicKitGlobal = {
  configure(config: {
    developerToken: string;
    app: { name: string; build: string };
  }): void;
  getInstance(): MusicKitInstance;
};

declare global {
  interface Window {
    MusicKit?: MusicKitGlobal;
  }
}

let scriptPromise: Promise<MusicKitGlobal> | null = null;
let configured = false;

function loadMusicKit(): Promise<MusicKitGlobal> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("MusicKit nécessite un navigateur."));
  }
  if (window.MusicKit) return Promise.resolve(window.MusicKit);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://js-cdn.music.apple.com/musickit/v3/musickit.js";
    script.async = true;
    script.dataset.musicflowMusickit = "true";
    script.addEventListener("load", () => {
      if (window.MusicKit) resolve(window.MusicKit);
      else reject(new Error("MusicKit n'a pas pu être initialisé."));
    });
    script.addEventListener("error", () => {
      reject(new Error("Chargement de MusicKit impossible."));
    });
    document.head.appendChild(script);
  });

  scriptPromise.catch(() => {
    scriptPromise = null;
  });

  return scriptPromise;
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "Connexion Apple Music impossible.";
}

export function AppleMusicConnect() {
  const router = useRouter();
  const musicRef = useRef<MusicKitInstance | null>(null);
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const response = await fetch("/api/connections/apple-music/token", {
          cache: "no-store",
        });
        const data = (await response.json()) as {
          token?: string;
          error?: string;
        };
        if (!response.ok || !data.token) {
          throw new Error(data.error ?? "Apple Music indisponible.");
        }

        const MusicKit = await loadMusicKit();
        if (cancelled) return;

        if (!configured) {
          MusicKit.configure({
            developerToken: data.token,
            app: { name: "MusicFlow", build: "1.0.0" },
          });
          configured = true;
        }

        musicRef.current = MusicKit.getInstance();
        setReady(true);
      } catch (error) {
        if (!cancelled) {
          console.error("[apple-music] initialisation failed", error);
          setReady(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  async function connect() {
    const music = musicRef.current;
    if (!music) {
      toast.error("Apple Music n'est pas encore prêt. Réessayez.");
      return;
    }

    setPending(true);
    try {
      const musicUserToken = await music.authorize();
      if (!musicUserToken) {
        throw new Error("Autorisation Apple Music annulée.");
      }

      const response = await fetch("/api/connections/apple-music/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ musicUserToken }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(data.error ?? "Connexion Apple Music impossible.");
      }

      toast.success("Apple Music connecté.");
      router.refresh();
    } catch (error) {
      const message = errorText(error);
      if (/cancel|abort|denied/i.test(message)) {
        toast.message("Connexion Apple Music annulée.");
      } else {
        toast.error(message);
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <Button size="sm" onClick={connect} disabled={pending || !ready}>
      {pending || !ready ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Plug className="h-3.5 w-3.5" />
      )}
      {pending ? "Connexion..." : ready ? "Connecter" : "Préparation..."}
    </Button>
  );
}
