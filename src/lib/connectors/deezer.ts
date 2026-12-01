import { ApiError } from "@/lib/http";
import type { PlatformId } from "@/lib/platforms";
import {
  ConnectorError,
  type AuthorizeParams,
  type ConnectorPlaylist,
  type ConnectorProfile,
  type ConnectorTrack,
  type MusicConnector,
} from "./types";

const API = "https://api.deezer.com";
const AUTHORIZE_URL = "https://connect.deezer.com/oauth/auth.php";
const TOKEN_URL = "https://connect.deezer.com/oauth/access_token.php";
const SCOPES = "basic_access,email,manage_library,offline_access";

interface DeezerTrack {
  id: number;
  title: string;
  title_short?: string;
  duration?: number;
  explicit_lyrics?: boolean;
  isrc?: string;
  preview?: string;
  link?: string;
  artist?: { name: string };
  album?: { title: string; cover_medium?: string };
}

interface DeezerList<T> {
  data: T[];
  next?: string;
  total?: number;
}

function credentials() {
  const id = process.env.DEEZER_CLIENT_ID;
  const secret = process.env.DEEZER_CLIENT_SECRET;
  if (!id || !secret) {
    throw new ConnectorError(
      "NOT_CONFIGURED",
      "Deezer n'est pas configuré (DEEZER_CLIENT_ID / DEEZER_CLIENT_SECRET).",
    );
  }
  return { id, secret };
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new ApiError(
      502,
      `Deezer a répondu ${response.status}.`,
      "DEEZER_API_ERROR",
    );
  }
  const payload = await response.json();
  if (payload && typeof payload === "object" && "error" in payload) {
    const error = payload.error as {
      type?: string;
      message?: string;
      code?: number;
    };
    throw new ApiError(
      error.code === 4 ? 429 : 502,
      `Deezer : ${error.message ?? error.type ?? "erreur inconnue"}`,
      "DEEZER_API_ERROR",
    );
  }
  return payload as T;
}

function toTrack(track: DeezerTrack): ConnectorTrack {
  return {
    id: String(track.id),
    title: track.title,
    artist: track.artist?.name ?? "Artiste inconnu",
    album: track.album?.title,
    duration: track.duration,
    explicit: track.explicit_lyrics,
    isrc: track.isrc,
    artworkUrl: track.album?.cover_medium,
    url: track.link,
  };
}

export const deezerConnector: MusicConnector = {
  id: "deezer" as PlatformId,

  isConfigured() {
    return Boolean(
      process.env.DEEZER_CLIENT_ID && process.env.DEEZER_CLIENT_SECRET,
    );
  },

  getAuthorizeUrl({ state, redirectUri }: AuthorizeParams) {
    const { id } = credentials();
    const url = new URL(AUTHORIZE_URL);
    url.searchParams.set("app_id", id);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("perms", SCOPES);
    url.searchParams.set("state", state);
    return url.toString();
  },

  async exchangeCode(code, _redirectUri) {
    const { id, secret } = credentials();
    const url = new URL(TOKEN_URL);
    url.searchParams.set("app_id", id);
    url.searchParams.set("secret", secret);
    url.searchParams.set("code", code);
    url.searchParams.set("output", "json");
    const response = await fetch(url);
    const text = await response.text();
    if (!response.ok) {
      throw new ApiError(
        502,
        `Échange de token Deezer refusé (${response.status}). ${text.slice(0, 200)}`,
        "DEEZER_TOKEN_ERROR",
      );
    }
    let data: { access_token?: string; expires?: number; error_reason?: string };
    try {
      data = JSON.parse(text);
    } catch {
      const params = new URLSearchParams(text);
      data = {
        access_token: params.get("access_token") ?? undefined,
        expires: params.get("expires")
          ? Number(params.get("expires"))
          : undefined,
      };
    }
    if (!data.access_token) {
      throw new ApiError(
        502,
        `Deezer n'a pas renvoyé de token. ${text.slice(0, 200)}`,
        "DEEZER_TOKEN_ERROR",
      );
    }
    return {
      accessToken: data.access_token,
      expiresAt: data.expires
        ? new Date(Date.now() + data.expires * 1000)
        : undefined,
      scope: SCOPES,
    };
  },

  async refresh(tokens) {
    // Deezer access tokens are long-lived when offline_access is granted.
    return tokens;
  },

  async getProfile(tokens): Promise<ConnectorProfile> {
    const me = await getJson<{
      id: number;
      name: string;
      picture_medium?: string;
    }>(`${API}/user/me?access_token=${encodeURIComponent(tokens.accessToken)}`);
    return {
      id: String(me.id),
      name: me.name,
      avatarUrl: me.picture_medium,
    };
  },

  async listPlaylists(tokens): Promise<ConnectorPlaylist[]> {
    const playlists: ConnectorPlaylist[] = [];
    let url: string | undefined =
      `${API}/user/me/playlists?limit=100&access_token=${encodeURIComponent(tokens.accessToken)}`;
    while (url) {
      const page: DeezerList<{
        id: number;
        title: string;
        description?: string;
        nb_tracks?: number;
        user?: { name?: string };
        picture_medium?: string;
      }> = await getJson(url);
      for (const item of page.data) {
        playlists.push({
          id: String(item.id),
          name: item.title,
          description: item.description,
          trackCount: item.nb_tracks,
          owner: item.user?.name,
          artworkUrl: item.picture_medium,
        });
      }
      url = page.next;
    }
    return playlists;
  },

  async getPlaylistTracks(tokens, playlistId): Promise<ConnectorTrack[]> {
    const tracks: ConnectorTrack[] = [];
    let url: string | undefined =
      `${API}/playlist/${encodeURIComponent(playlistId)}/tracks?limit=100&access_token=${encodeURIComponent(tokens.accessToken)}`;
    while (url) {
      const page: DeezerList<DeezerTrack> = await getJson(url);
      tracks.push(...page.data.map(toTrack));
      url = page.next;
    }
    return tracks;
  },

  async searchTrack(_tokens, query, limit): Promise<ConnectorTrack[]> {
    const page = await getJson<DeezerList<DeezerTrack>>(
      `${API}/search/track?q=${encodeURIComponent(query)}&limit=${Math.min(10, Math.max(1, limit))}`,
    );
    return page.data.map(toTrack);
  },

  async createPlaylist(tokens, name, description) {
    const body = new URLSearchParams({
      title: name,
      description: description ?? "",
      access_token: tokens.accessToken,
    });
    const response = await fetch(`${API}/user/me/playlists`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    const data = (await response.json()) as { id?: number; error?: unknown };
    if (!response.ok || !data.id) {
      throw new ApiError(
        502,
        "Impossible de créer la playlist Deezer.",
        "DEEZER_CREATE_ERROR",
      );
    }
    return { id: String(data.id), name };
  },

  async addTracks(tokens, playlistId, trackIds) {
    for (let i = 0; i < trackIds.length; i += 100) {
      const chunk = trackIds.slice(i, i + 100);
      const url = `${API}/playlist/${encodeURIComponent(playlistId)}/tracks?songs=${chunk.join(",")}&access_token=${encodeURIComponent(tokens.accessToken)}`;
      const response = await fetch(url, { method: "POST" });
      const data = (await response.json()) as { error?: unknown };
      if (!response.ok || data.error) {
        throw new ApiError(
          502,
          "Impossible d'ajouter des titres à la playlist Deezer.",
          "DEEZER_ADD_ERROR",
        );
      }
    }
  },
};
