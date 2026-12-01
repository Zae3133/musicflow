import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "MusicFlow — Transférez votre musique, sans friction",
    template: "%s · MusicFlow",
  },
  description:
    "MusicFlow transfère vos playlists, albums et bibliothèques entre Spotify, Deezer, SoundCloud, TIDAL et plus encore, avec un moteur de correspondance intelligent.",
  keywords: [
    "transfert playlist",
    "Spotify vers Deezer",
    "migrer musique",
    "music transfer",
    "Soundiiz alternative",
  ],
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  ),
  openGraph: {
    title: "MusicFlow — Transférez votre musique, sans friction",
    description:
      "Vos playlists voyagent de plateforme en plateforme avec un matching fiable et transparent.",
    type: "website",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#08080b",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" className="dark" suppressHydrationWarning>
      <body>
        {children}
        <Toaster
          theme="dark"
          position="bottom-right"
          toastOptions={{
            style: {
              background: "rgba(18,18,24,0.95)",
              border: "1px solid rgba(255,255,255,0.08)",
              color: "#f5f5f7",
            },
          }}
        />
      </body>
    </html>
  );
}
