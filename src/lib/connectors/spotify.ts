import { ApiError } from "@/lib/http";
import type { PlatformId } from "@/lib/platforms";
import {
  ConnectorError,
  type AuthorizeParams,
  type ConnectorPlaylist,
  type ConnectorProfile,
  type ConnectorTrack,
  type MusicConnector,
  type OAuthTokens,
} from "./types";

const API = "https://api.spotify.com/v1";
const TOKEN_URL = "https://accounts.spotify.com/api/token";
const AUTHORIZE_URL = "https://accounts.spotify.com/authorize";

const SCOPES = [
  "user-read-private",
  "user-read-email",
  "playlist-read-private",
  "playlist-read-collaborative",
  "playlist-modify-private",
  "playlist-modify-public",
].join(" ");

interface SpotifyImage {
  url: string;
}
interface SpotifyArtist {
  name: string;
}
interface SpotifyTrack {
  id: string;
  name: string;
  artists: SpotifyArtist[];
  album?: { name: string; images?: SpotifyImage[]; release_date?: string };
  duration_ms?: number;
  explicit?: boolean;
  external_ids?: { isrc?: string };
  external_urls?: { spotify?: string };
  type?: string;
}

function clientCredentials() {
  const id = process.env.SPOTIFY_CLIENT_ID;
  const secret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!id || !secret) {
    throw new ConnectorError(
      "NOT_CONFIGURED",
      "Spotify n'est pas configuré (SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET).",
    );
  }
  return { id, secret };
}

async function tokenRequest(body: URLSearchParams): Promise<OAuthTokens> {
  const { id, secret } = clientCredentials();
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
    },
    body,
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new ApiError(
      502,
      `Échange de token Spotify refusé (${response.status}). ${text.slice(0, 200)}`,
      "SPOTIFY_TOKEN_ERROR",
    );
  }
  const data = (await response.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
    token_type?: string;
  };
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: data.expires_in
      ? new Date(Date.now() + data.expires_in * 1000)
      : undefined,
    scope: data.scope,
    tokenType: data.token_type,
  };
}

async function api<T>(
  tokens: OAuthTokens,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${tokens.accessToken}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new ApiError(
      response.status === 401 ? 401 : 502,
      `Spotify API ${response.status} sur ${path}. ${text.slice(0, 200)}`,
      "SPOTIFY_API_ERROR",
    );
  }
  if (response.status === 204) return {} as T;
  return (await response.json()) as T;
}

function toTrack(track: SpotifyTrack): ConnectorTrack {
  return {
    id: track.id,
    title: track.name,
    artist: track.artists.map((artist) => artist.name).join(", "),
    album: track.album?.name,
    duration: track.duration_ms ? Math.round(track.duration_ms / 1000) : undefined,
    explicit: track.explicit,
    isrc: track.external_ids?.isrc,
    artworkUrl: track.album?.images?.[0]?.url,
    url: track.external_urls?.spotify,
  };
}

export const spotifyConnector: MusicConnector = {
  id: "spotify" as PlatformId,

  isConfigured() {
    return Boolean(
      process.env.SPOTIFY_CLIENT_ID && process.env.SPOTIFY_CLIENT_SECRET,
    );
  },

  getAuthorizeUrl({ state, redirectUri }: AuthorizeParams) {
    const { id } = clientCredentials();
    const url = new URL(AUTHORIZE_URL);
    url.searchParams.set("client_id", id);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("scope", SCOPES);
    url.searchParams.set("state", state);
    url.searchParams.set("show_dialog", "false");
    return url.toString();
  },

  async exchangeCode(code, redirectUri) {
    return tokenRequest(
      new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
      }),
    );
  },

  async refresh(tokens) {
    if (!tokens.refreshToken) {
      throw new ConnectorError(
        "NO_REFRESH_TOKEN",
        "Aucun refresh token Spotify disponible, reconnectez le compte.",
      );
    }
    return tokenRequest(
      new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: tokens.refreshToken,
      }),
    );
  },

  async getProfile(tokens): Promise<ConnectorProfile> {
    const me = await api<{
      id: string;
      display_name?: string;
      email?: string;
      images?: SpotifyImage[];
    }>(tokens, "/me");
    return {
      id: me.id,
      name: me.display_name ?? me.email ?? "Compte Spotify",
      avatarUrl: me.images?.[0]?.url,
    };
  },

  async listPlaylists(tokens): Promise<ConnectorPlaylist[]> {
    const playlists: ConnectorPlaylist[] = [];
    let offset = 0;
    for (;;) {
      const page = await api<{
        items: Array<{
          id: string;
          name: string;
          description?: string;
          tracks?: { total: number };
          owner?: { display_name?: string };
          images?: SpotifyImage[];
        } | null>;
        next: string | null;
      }>(tokens, `/me/playlists?limit=50&offset=${offset}`);
      for (const item of page.items) {
        if (!item) continue;
        playlists.push({
          id: item.id,
          name: item.name,
          description: item.description ?? undefined,
          trackCount: item.tracks?.total,
          owner: item.owner?.display_name,
          artworkUrl: item.images?.[0]?.url,
        });
      }
      if (!page.next) break;
      offset += 50;
    }
    return playlists;
  },

  async getPlaylistTracks(tokens, playlistId): Promise<ConnectorTrack[]> {
    const tracks: ConnectorTrack[] = [];
    let offset = 0;
    for (;;) {
      const page = await api<{
        items: Array<{ track: SpotifyTrack | null }>;
        next: string | null;
      }>(
        tokens,
        `/playlists/${encodeURIComponent(playlistId)}/tracks?limit=100&offset=${offset}`,
      );
      for (const item of page.items) {
        if (!item.track || !item.track.id) continue;
        tracks.push(toTrack(item.track));
      }
      if (!page.next) break;
      offset += 100;
    }
    return tracks;
  },

  async searchTrack(tokens, query, limit): Promise<ConnectorTrack[]> {
    if (!tokens) {
      throw new ConnectorError("AUTH_REQUIRED", "Spotify nécessite un compte connecté.");
    }
    const params = new URLSearchParams({
      q: query,
      type: "track",
      limit: String(Math.min(10, Math.max(1, limit))),
      market: "from_token",
    });
    const result = await api<{ tracks: { items: SpotifyTrack[] } }>(
      tokens,
      `/search?${params.toString()}`,
    );
    return result.tracks.items.filter((track) => track.id).map(toTrack);
  },

  async createPlaylist(tokens, name, description, accountId) {
    const created = await api<{ id: string; name: string }>(
      tokens,
      `/users/${encodeURIComponent(accountId)}/playlists`,
      {
        method: "POST",
        body: JSON.stringify({
          name,
          description: description ?? "",
          public: false,
        }),
      },
    );
    return { id: created.id, name: created.name };
  },

  async addTracks(tokens, playlistId, trackIds) {
    for (let i = 0; i < trackIds.length; i += 100) {
      const chunk = trackIds.slice(i, i + 100);
      await api(tokens, `/playlists/${encodeURIComponent(playlistId)}/tracks`, {
        method: "POST",
        body: JSON.stringify({ uris: chunk.map((id) => `spotify:track:${id}`) }),
      });
    }
  },
};
