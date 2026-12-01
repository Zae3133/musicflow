export const PLATFORM_IDS = [
  "spotify",
  "apple-music",
  "youtube-music",
  "deezer",
  "tidal",
  "amazon-music",
  "soundcloud",
  "qobuz",
] as const;

export type PlatformId = (typeof PLATFORM_IDS)[number];

export type PlatformStatus =
  | "live"
  | "beta"
  | "requires-approval"
  | "requires-setup"
  | "unsupported";

export interface PlatformCapabilities {
  readLibrary: boolean;
  createPlaylist: boolean;
  search: boolean;
  oauth: boolean;
  /** Authorization happens in the browser (e.g. MusicKit JS), not via OAuth redirect. */
  clientAuth?: boolean;
}

export interface PlatformMeta {
  id: PlatformId;
  name: string;
  tagline: string;
  /** Brand accent used for gradients and icon tiles. */
  color: string;
  colorSecondary: string;
  initials: string;
  status: PlatformStatus;
  capabilities: PlatformCapabilities;
  /** Human-readable reason when a platform cannot be fully supported. */
  limitation?: string;
  docsUrl: string;
  /** What the operator must provide to activate the connector. */
  setup: string;
}

export const PLATFORMS: PlatformMeta[] = [
  {
    id: "spotify",
    name: "Spotify",
    tagline: "Web API officielle",
    color: "#1DB954",
    colorSecondary: "#0f7a37",
    initials: "S",
    status: "live",
    capabilities: {
      readLibrary: true,
      createPlaylist: true,
      search: true,
      oauth: true,
    },
    docsUrl: "https://developer.spotify.com/documentation/web-api",
    setup: "Créez une app sur le Spotify Developer Dashboard et ajoutez l'URL de redirection.",
  },
  {
    id: "apple-music",
    name: "Apple Music",
    tagline: "MusicKit / Apple Music API",
    color: "#FA243C",
    colorSecondary: "#b0152a",
    initials: "A",
    status: "requires-setup",
    capabilities: {
      readLibrary: true,
      createPlaylist: true,
      search: true,
      oauth: false,
      clientAuth: true,
    },
    limitation:
      "La connexion se fait dans le navigateur via MusicKit JS avec votre compte Apple Music. Le serveur signe les appels avec une clé développeur (.p8) et un abonnement Apple Music actif est requis.",
    docsUrl: "https://developer.apple.com/documentation/applemusicapi",
    setup:
      "Renseignez APPLE_MUSIC_TEAM_ID, APPLE_MUSIC_KEY_ID et la clé .p8 pour activer la connexion MusicKit.",
  },
  {
    id: "youtube-music",
    name: "YouTube Music",
    tagline: "Aucune API publique officielle",
    color: "#FF0033",
    colorSecondary: "#b30024",
    initials: "Y",
    status: "unsupported",
    capabilities: {
      readLibrary: false,
      createPlaylist: false,
      search: false,
      oauth: false,
    },
    limitation:
      "YouTube Music ne propose pas d'API publique officielle pour les bibliothèques et playlists. Nous ne simulons pas cette intégration. Une solution passerait par l'API YouTube Data (vidéos, pas l'application Music) ou un service non officiel, hors périmètre.",
    docsUrl: "https://developers.google.com/youtube/v3",
    setup: "Non disponible : nécessiterait un accès non officiel, volontairement non implémenté.",
  },
  {
    id: "deezer",
    name: "Deezer",
    tagline: "API Deezer officielle",
    color: "#A238FF",
    colorSecondary: "#6d1fb8",
    initials: "D",
    status: "live",
    capabilities: {
      readLibrary: true,
      createPlaylist: true,
      search: true,
      oauth: true,
    },
    docsUrl: "https://developers.deezer.com/api",
    setup: "Créez une app sur developers.deezer.com et ajoutez l'URL de redirection.",
  },
  {
    id: "tidal",
    name: "TIDAL",
    tagline: "TIDAL Open API",
    color: "#00FFFF",
    colorSecondary: "#009999",
    initials: "T",
    status: "requires-approval",
    capabilities: {
      readLibrary: true,
      createPlaylist: true,
      search: true,
      oauth: true,
    },
    limitation:
      "L'accès à la TIDAL Open API est soumis à validation par TIDAL. Le connecteur est implémenté, mais reste inactif tant que votre application n'est pas approuvée.",
    docsUrl: "https://developer.tidal.com/documentation",
    setup: "Demandez un accès sur developer.tidal.com, puis renseignez TIDAL_CLIENT_ID / TIDAL_CLIENT_SECRET.",
  },
  {
    id: "amazon-music",
    name: "Amazon Music",
    tagline: "Pas d'API consommateur publique",
    color: "#25D1DA",
    colorSecondary: "#17939a",
    initials: "AM",
    status: "unsupported",
    capabilities: {
      readLibrary: false,
      createPlaylist: false,
      search: false,
      oauth: false,
    },
    limitation:
      "Amazon Music ne publie pas d'API consommateur permettant de lire ou créer des playlists. Seuls des partenariats entreprise existent. Nous ne simulons pas cette connexion.",
    docsUrl: "https://developer.amazon.com/music",
    setup: "Non disponible publiquement.",
  },
  {
    id: "soundcloud",
    name: "SoundCloud",
    tagline: "API SoundCloud officielle",
    color: "#FF5500",
    colorSecondary: "#b33c00",
    initials: "SC",
    status: "live",
    capabilities: {
      readLibrary: true,
      createPlaylist: true,
      search: true,
      oauth: true,
    },
    docsUrl: "https://developers.soundcloud.com/docs/api",
    setup: "Identifiants déjà configurés. Ajoutez l'URL de redirection dans votre app SoundCloud.",
  },
  {
    id: "qobuz",
    name: "Qobuz",
    tagline: "API partenenaire Qobuz",
    color: "#2D9CDB",
    colorSecondary: "#1c6a96",
    initials: "Q",
    status: "requires-approval",
    capabilities: {
      readLibrary: true,
      createPlaylist: true,
      search: true,
      oauth: true,
    },
    limitation:
      "L'API Qobuz est réservée aux partenaires et nécessite un app_id/app_secret validés. Le connecteur est préparé mais désactivé sans accès partenaire.",
    docsUrl: "https://www.qobuz.com/developer",
    setup: "Obtenez un accès partenaire Qobuz, puis renseignez QOBUZ_APP_ID / QOBUZ_APP_SECRET.",
  },
];

export function getPlatform(id: string): PlatformMeta | undefined {
  return PLATFORMS.find((platform) => platform.id === id);
}
