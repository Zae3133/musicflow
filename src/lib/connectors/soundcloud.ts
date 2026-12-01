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

const API = "https://api.soundcloud.com";
const AUTHORIZE_URL = "https://secure.soundcloud.com/authorize";
const TOKEN_URL = "https://secure.soundcloud.com/oauth/token";

interface SCTrack {
  id: number;
  title: string;
  user?: { username?: string };
  user_username?: string;
  genre?: string;
  duration?: number;
  permalink_url?: string;
  artwork_url?: string;
  track?: SCTrack;
  isrc?: string;
}

interface SCPlaylist {
  id: number;
  title: string;
  description?: string;
  track_count?: number;
  user?: { username?: string };
  artwork_url?: string;
  tracks?: SCTrack[];
}

function credentials() {
  const id = process.env.SOUNDCLOUD_CLIENT_ID;
  const secret = process.env.SOUNDCLOUD_CLIENT_SECRET;
  if (!id || !secret) {
    throw new ConnectorError(
      "NOT_CONFIGURED",
      "SoundCloud n'est pas configuré (SOUNDCLOUD_CLIENT_ID / SOUNDCLOUD_CLIENT_SECRET).",
    );
  }
  return { id, secret };
}

async function scApi<T>(
  tokens: OAuthTokens,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `OAuth ${tokens.accessToken}`,
      Accept: "application/json",
      ...(init.headers ?? {}),
    },
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new ApiError(
      response.status === 401 || response.status === 403
        ? response.status
        : 502,
      `SoundCloud API ${response.status} sur ${path}. ${text.slice(0, 200)}`,
      "SOUNDCLOUD_API_ERROR",
    );
  }
  if (response.status === 204) return {} as T;
  return (await response.json()) as T;
}

function toTrack(raw: SCTrack): ConnectorTrack | null {
  const track = raw.track ?? raw;
  if (!track?.id) return null;
  return {
    id: String(track.id),
    title: track.title,
    artist: track.user?.username ?? track.user_username ?? "Artiste inconnu",
    album: track.genre && track.genre.length > 0 ? track.genre : undefined,
    duration: track.duration ? Math.round(track.duration / 1000) : undefined,
    isrc: track.isrc,
    artworkUrl: track.artwork_url?.replace("-large", "-t500x500"),
    url: track.permalink_url,
  };
}

function toPlaylist(item: SCPlaylist): ConnectorPlaylist {
  return {
    id: String(item.id),
    name: item.title,
    description: item.description,
    trackCount: item.track_count,
    owner: item.user?.username,
    artworkUrl: item.artwork_url?.replace("-large", "-t500x500"),
  };
}

export const soundcloudConnector: MusicConnector = {
  id: "soundcloud" as PlatformId,
  requiresPkce: true,

  isConfigured() {
    return Boolean(
      process.env.SOUNDCLOUD_CLIENT_ID && process.env.SOUNDCLOUD_CLIENT_SECRET,
    );
  },

  getAuthorizeUrl({ state, redirectUri, codeChallenge }: AuthorizeParams) {
    const { id } = credentials();
    if (!codeChallenge) {
      throw new ConnectorError("PKCE_REQUIRED", "SoundCloud exige PKCE.");
    }
    const url = new URL(AUTHORIZE_URL);
    url.searchParams.set("client_id", id);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("state", state);
    url.searchParams.set("code_challenge", codeChallenge);
    url.searchParams.set("code_challenge_method", "S256");
    return url.toString();
  },

  async exchangeCode(code, redirectUri, codeVerifier) {
    const { id, secret } = credentials();
    const body = new URLSearchParams({
      grant_type: "authorization_code",
      client_id: id,
      client_secret: secret,
      redirect_uri: redirectUri,
      code,
    });
    if (codeVerifier) body.set("code_verifier", codeVerifier);

    const response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    const text = await response.text();
    if (!response.ok) {
      throw new ApiError(
        502,
        `Échange de token SoundCloud refusé (${response.status}). ${text.slice(0, 200)}`,
        "SOUNDCLOUD_TOKEN_ERROR",
      );
    }
    const data = JSON.parse(text) as {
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
  },

  async refresh(tokens) {
    if (!tokens.refreshToken) {
      throw new ConnectorError(
        "NO_REFRESH_TOKEN",
        "Aucun refresh token SoundCloud, reconnectez le compte.",
      );
    }
    const { id, secret } = credentials();
    const response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        client_id: id,
        client_secret: secret,
        refresh_token: tokens.refreshToken,
      }),
    });
    const text = await response.text();
    if (!response.ok) {
      throw new ApiError(
        502,
        `Rafraîchissement du token SoundCloud refusé (${response.status}). ${text.slice(0, 200)}`,
        "SOUNDCLOUD_TOKEN_ERROR",
      );
    }
    const data = JSON.parse(text) as {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
    };
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? tokens.refreshToken,
      expiresAt: data.expires_in
        ? new Date(Date.now() + data.expires_in * 1000)
        : undefined,
    };
  },

  async getProfile(tokens): Promise<ConnectorProfile> {
    const me = await scApi<{
      id: number;
      username: string;
      full_name?: string;
      avatar_url?: string;
    }>(tokens, "/me");
    return {
      id: String(me.id),
      name: me.full_name || me.username,
      avatarUrl: me.avatar_url,
    };
  },

  async listPlaylists(tokens): Promise<ConnectorPlaylist[]> {
    const playlists: ConnectorPlaylist[] = [];
    let path: string | null = "/me/playlists?limit=50&linked_partitioning=1";
    while (path) {
      const page: { collection: SCPlaylist[]; next_href?: string | null } =
        await scApi(tokens, path);
      playlists.push(...page.collection.map(toPlaylist));
      path = page.next_href ? page.next_href.replace(API, "") : null;
    }
    return playlists;
  },

  async getPlaylistTracks(tokens, playlistId): Promise<ConnectorTrack[]> {
    const tracks: ConnectorTrack[] = [];
    const playlist = await scApi<SCPlaylist>(
      tokens,
      `/playlists/${encodeURIComponent(playlistId)}`,
    );
    if (playlist.tracks) {
      for (const raw of playlist.tracks) {
        const track = toTrack(raw);
        if (track) tracks.push(track);
      }
      return tracks;
    }
    const page = await scApi<{ collection: SCTrack[] }>(
      tokens,
      `/playlists/${encodeURIComponent(playlistId)}/tracks?limit=200&linked_partitioning=1`,
    );
    for (const raw of page.collection) {
      const track = toTrack(raw);
      if (track) tracks.push(track);
    }
    return tracks;
  },

  async searchTrack(tokens, query, limit): Promise<ConnectorTrack[]> {
    if (!tokens) {
      throw new ConnectorError("AUTH_REQUIRED", "SoundCloud nécessite un compte connecté.");
    }
    const page = await scApi<SCPlaylist[] | { collection: SCTrack[] }>(
      tokens,
      `/tracks?q=${encodeURIComponent(query)}&limit=${Math.min(10, Math.max(1, limit))}&linked_partitioning=1`,
    );
    const items = Array.isArray(page) ? page : page.collection;
    return items
      .map((item) => toTrack(item as SCTrack))
      .filter((item): item is ConnectorTrack => item !== null);
  },

  async createPlaylist(tokens, name, description, _accountId) {
    const body = new URLSearchParams();
    body.set("playlist[title]", name);
    body.set("playlist[sharing]", "private");
    if (description) body.set("playlist[description]", description);
    const created = await scApi<SCPlaylist>(tokens, "/playlists", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    return { id: String(created.id), name: created.title };
  },

  async addTracks(tokens, playlistId, trackIds) {
    const existing = await scApi<SCPlaylist>(
      tokens,
      `/playlists/${encodeURIComponent(playlistId)}`,
    );
    const current = (existing.tracks ?? [])
      .map((track) => track.id)
      .filter((id): id is number => typeof id === "number");
    const next = Array.from(new Set([...current, ...trackIds.map(Number)]));

    const body = new URLSearchParams();
    next.forEach((id, index) => {
      body.set(`playlist[tracks][${index}][id]`, String(id));
    });

    const response = await fetch(`${API}/playlists/${encodeURIComponent(playlistId)}`, {
      method: "PUT",
      headers: {
        Authorization: `OAuth ${tokens.accessToken}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });
    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new ApiError(
        502,
        `Impossible de mettre à jour la playlist SoundCloud (${response.status}). ${text.slice(0, 200)}`,
        "SOUNDCLOUD_ADD_ERROR",
      );
    }
  },
};
