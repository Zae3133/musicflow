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

const API = "https://openapi.tidal.com/v2";
const AUTHORIZE_URL = "https://login.tidal.com/authorize";
const TOKEN_URL = "https://auth.tidal.com/v1/oauth2/token";
const SCOPES = [
  "user.read",
  "collection.read",
  "playlists.read",
  "playlists.write",
  "search.read",
].join(" ");

interface JsonApiResource {
  id: string;
  type: string;
  attributes?: Record<string, unknown>;
  relationships?: Record<string, { data?: unknown }>;
}
interface JsonApiDocument {
  data?: JsonApiResource | JsonApiResource[];
  included?: JsonApiResource[];
}

function credentials() {
  const id = process.env.TIDAL_CLIENT_ID;
  const secret = process.env.TIDAL_CLIENT_SECRET;
  if (!id || !secret) {
    throw new ConnectorError(
      "NOT_CONFIGURED",
      "TIDAL n'est pas configuré (TIDAL_CLIENT_ID / TIDAL_CLIENT_SECRET) ou votre app n'est pas encore approuvée.",
    );
  }
  return { id, secret };
}

function parseDuration(value: unknown): number | undefined {
  if (typeof value === "number") return Math.round(value);
  if (typeof value === "string") {
    const iso = value.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
    if (iso) {
      const [, h, m, s] = iso;
      return (
        Number(h ?? 0) * 3600 + Number(m ?? 0) * 60 + Number(s ?? 0)
      );
    }
    const numeric = Number(value);
    if (!Number.isNaN(numeric)) return Math.round(numeric);
  }
  return undefined;
}

function str(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

async function tidalApi<T extends JsonApiDocument>(
  tokens: OAuthTokens,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${tokens.accessToken}`,
      Accept: "application/vnd.api+json",
      "Content-Type": "application/vnd.api+json",
      ...(init.headers ?? {}),
    },
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new ApiError(
      response.status === 401 || response.status === 403
        ? response.status
        : 502,
      `TIDAL API ${response.status} sur ${path}. ${text.slice(0, 200)}`,
      "TIDAL_API_ERROR",
    );
  }
  if (response.status === 204) return {} as T;
  return (await response.json()) as T;
}

function itemsOf(doc: JsonApiDocument): JsonApiResource[] {
  const data = doc.data;
  if (!data) return [];
  return Array.isArray(data) ? data : [data];
}

function artistName(
  resource: JsonApiResource,
  included: JsonApiResource[],
): string {
  const attrArtists = resource.attributes?.artists;
  if (Array.isArray(attrArtists)) {
    const names = attrArtists
      .map((artist) =>
        typeof artist === "string"
          ? artist
          : str((artist as Record<string, unknown>)?.name),
      )
      .filter((name): name is string => Boolean(name));
    if (names.length) return names.join(", ");
  }
  const rel = resource.relationships?.artists?.data;
  const refs = Array.isArray(rel) ? rel : rel ? [rel] : [];
  const names = refs
    .map((ref) => {
      const id = (ref as { id?: string })?.id;
      return included.find((item) => item.id === id);
    })
    .map((item) => str(item?.attributes?.name))
    .filter((name): name is string => Boolean(name));
  return names.length ? names.join(", ") : "Artiste inconnu";
}

function toTrack(
  resource: JsonApiResource,
  included: JsonApiResource[],
): ConnectorTrack {
  const attrs = resource.attributes ?? {};
  return {
    id: resource.id,
    title: str(attrs.title) ?? "Titre inconnu",
    artist: artistName(resource, included),
    album: str(attrs.albumName) ?? str(attrs.album),
    duration: parseDuration(attrs.duration),
    explicit: typeof attrs.explicit === "boolean" ? attrs.explicit : undefined,
    isrc: str(attrs.isrc),
    artworkUrl: str(attrs.image) ?? str(attrs.artwork),
  };
}

export const tidalConnector: MusicConnector = {
  id: "tidal" as PlatformId,
  requiresPkce: true,

  isConfigured() {
    return Boolean(
      process.env.TIDAL_CLIENT_ID && process.env.TIDAL_CLIENT_SECRET,
    );
  },

  getAuthorizeUrl({ state, redirectUri, codeChallenge }: AuthorizeParams) {
    const { id } = credentials();
    if (!codeChallenge) {
      throw new ConnectorError("PKCE_REQUIRED", "TIDAL exige PKCE.");
    }
    const url = new URL(AUTHORIZE_URL);
    url.searchParams.set("client_id", id);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("scope", SCOPES);
    url.searchParams.set("state", state);
    url.searchParams.set("code_challenge", codeChallenge);
    url.searchParams.set("code_challenge_method", "S256");
    return url.toString();
  },

  async exchangeCode(code, redirectUri, codeVerifier) {
    const { id, secret } = credentials();
    const body = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      client_id: id,
    });
    if (codeVerifier) body.set("code_verifier", codeVerifier);
    const response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      },
      body,
    });
    const text = await response.text();
    if (!response.ok) {
      throw new ApiError(
        502,
        `Échange de token TIDAL refusé (${response.status}). ${text.slice(0, 200)}`,
        "TIDAL_TOKEN_ERROR",
      );
    }
    const data = JSON.parse(text) as {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
      scope?: string;
    };
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: data.expires_in
        ? new Date(Date.now() + data.expires_in * 1000)
        : undefined,
      scope: data.scope,
    };
  },

  async refresh(tokens) {
    if (!tokens.refreshToken) {
      throw new ConnectorError(
        "NO_REFRESH_TOKEN",
        "Aucun refresh token TIDAL, reconnectez le compte.",
      );
    }
    const { id, secret } = credentials();
    const response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: tokens.refreshToken,
      }),
    });
    const text = await response.text();
    if (!response.ok) {
      throw new ApiError(
        502,
        `Rafraîchissement du token TIDAL refusé (${response.status}). ${text.slice(0, 200)}`,
        "TIDAL_TOKEN_ERROR",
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
    const doc = await tidalApi<JsonApiDocument>(tokens, "/users/me");
    const resource = itemsOf(doc)[0];
    return {
      id: resource?.id ?? tokens.accountId ?? "me",
      name:
        str(resource?.attributes?.username) ??
        str(resource?.attributes?.name) ??
        "Compte TIDAL",
    };
  },

  async listPlaylists(tokens): Promise<ConnectorPlaylist[]> {
    const userId = tokens.accountId ?? "me";
    const doc = await tidalApi<JsonApiDocument>(
      tokens,
      `/userCollections/${encodeURIComponent(userId)}/relationships/playlists?countryCode=US&include=items`,
    );
    return itemsOf(doc).map((item) => ({
      id: item.id,
      name: str(item.attributes?.name) ?? "Playlist TIDAL",
      description: str(item.attributes?.description),
      trackCount:
        typeof item.attributes?.numberOfItems === "number"
          ? (item.attributes.numberOfItems as number)
          : undefined,
    }));
  },

  async getPlaylistTracks(tokens, playlistId): Promise<ConnectorTrack[]> {
    const doc = await tidalApi<JsonApiDocument>(
      tokens,
      `/playlists/${encodeURIComponent(playlistId)}/relationships/items?countryCode=US&include=items`,
    );
    const included = doc.included ?? [];
    return itemsOf(doc).map((item) => toTrack(item, included));
  },

  async searchTrack(tokens, query, limit): Promise<ConnectorTrack[]> {
    if (!tokens) {
      throw new ConnectorError("AUTH_REQUIRED", "TIDAL nécessite un compte connecté.");
    }
    const doc = await tidalApi<JsonApiDocument>(
      tokens,
      `/searchResults/${encodeURIComponent(query)}?countryCode=US&include=tracks`,
    );
    const included = doc.included ?? [];
    return itemsOf(doc)
      .filter((item) => item.type === "tracks")
      .slice(0, limit)
      .map((item) => toTrack(item, included));
  },

  async createPlaylist(tokens, name, description): Promise<ConnectorPlaylist> {
    const userId = tokens.accountId ?? "me";
    const doc = await tidalApi<JsonApiDocument>(
      tokens,
      `/userCollections/${encodeURIComponent(userId)}/relationships/playlists`,
      {
        method: "POST",
        body: JSON.stringify({
          data: {
            type: "playlists",
            attributes: {
              name,
              description: description ?? "",
            },
          },
        }),
      },
    );
    const created = itemsOf(doc)[0];
    if (!created?.id) {
      throw new ApiError(502, "TIDAL n'a pas renvoyé la playlist créée.", "TIDAL_CREATE_ERROR");
    }
    return { id: created.id, name };
  },

  async addTracks(tokens, playlistId, trackIds) {
    for (let i = 0; i < trackIds.length; i += 100) {
      const chunk = trackIds.slice(i, i + 100);
      await tidalApi<JsonApiDocument>(
        tokens,
        `/playlists/${encodeURIComponent(playlistId)}/relationships/items`,
        {
          method: "POST",
          body: JSON.stringify({
            data: chunk.map((id) => ({ type: "tracks", id })),
          }),
        },
      );
    }
  },
};
