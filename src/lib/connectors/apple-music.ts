import {
  appleArtwork,
  appleMusicConfig,
  appleMusicRequest,
} from "@/lib/apple-music";
import type { PlatformId } from "@/lib/platforms";
import {
  ConnectorError,
  type ConnectorPlaylist,
  type ConnectorProfile,
  type ConnectorTrack,
  type MusicConnector,
  type OAuthTokens,
} from "./types";

interface AppleArtworkResource {
  url?: string;
}

interface ApplePlayParams {
  id?: string;
  catalogId?: string;
}

interface AppleSongAttributes {
  name?: string;
  artistName?: string;
  albumName?: string;
  durationInMillis?: number;
  isrc?: string;
  contentRating?: string;
  artwork?: AppleArtworkResource;
  playParams?: ApplePlayParams;
}

interface ApplePlaylistAttributes {
  name?: string;
  description?: unknown;
  trackCount?: number;
  artwork?: AppleArtworkResource;
}

interface AppleResource<A> {
  id: string;
  type?: string;
  attributes?: A;
}

interface AppleList<A> {
  data?: AppleResource<A>[];
  next?: string;
}

interface AppleSearchResponse {
  results?: {
    songs?: {
      data?: AppleResource<AppleSongAttributes>[];
    };
  };
}

interface AppleStorefrontResponse {
  data?: {
    id: string;
    attributes?: { name?: string };
  }[];
}

function descriptionOf(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    const record = value as { standard?: string; short?: string };
    return record.standard ?? record.short;
  }
  return undefined;
}

function mapSong(item: AppleResource<AppleSongAttributes>): ConnectorTrack {
  const attributes = item.attributes ?? {};
  const id =
    attributes.playParams?.catalogId ??
    attributes.playParams?.id ??
    item.id;

  return {
    id,
    title: attributes.name ?? "Titre inconnu",
    artist: attributes.artistName ?? "Artiste inconnu",
    album: attributes.albumName,
    duration:
      typeof attributes.durationInMillis === "number"
        ? Math.round(attributes.durationInMillis / 1000)
        : undefined,
    explicit: attributes.contentRating === "explicit",
    isrc: attributes.isrc,
    artworkUrl: appleArtwork(attributes.artwork),
  };
}

async function paginate<A>(
  path: string,
  tokens: OAuthTokens,
  maxPages = 20,
): Promise<AppleResource<A>[]> {
  const resources: AppleResource<A>[] = [];
  let next: string | undefined = path;

  for (let page = 0; next && page < maxPages; page += 1) {
    const response: AppleList<A> = await appleMusicRequest<AppleList<A>>(
      next,
      tokens,
    );
    resources.push(...(response.data ?? []));
    next = response.next;
  }

  return resources;
}

export const appleMusicConnector: MusicConnector = {
  id: "apple-music" as PlatformId,
  isConfigured: () => appleMusicConfig().configured,
  requiresPkce: false,

  getAuthorizeUrl() {
    throw new ConnectorError(
      "MUSICKIT_REQUIRED",
      "Apple Music se connecte via MusicKit dans le navigateur.",
    );
  },

  async exchangeCode() {
    throw new ConnectorError(
      "MUSICKIT_REQUIRED",
      "Apple Music se connecte via MusicKit dans le navigateur.",
    );
  },

  async refresh(tokens) {
    return tokens;
  },

  async getProfile(tokens): Promise<ConnectorProfile> {
    const response = await appleMusicRequest<AppleStorefrontResponse>(
      "/v1/me/storefront",
      tokens,
    );
    const storefront = response.data?.[0];
    return {
      id: "apple-music",
      name: storefront?.attributes?.name
        ? `Apple Music · ${storefront.attributes.name}`
        : "Apple Music",
    };
  },

  async listPlaylists(tokens): Promise<ConnectorPlaylist[]> {
    const items = await paginate<ApplePlaylistAttributes>(
      "/v1/me/library/playlists?limit=100",
      tokens,
    );

    return items.map((item) => ({
      id: item.id,
      name: item.attributes?.name ?? "Playlist Apple Music",
      description: descriptionOf(item.attributes?.description),
      trackCount: item.attributes?.trackCount,
      owner: "Apple Music",
      artworkUrl: appleArtwork(item.attributes?.artwork),
    }));
  },

  async getPlaylistTracks(
    tokens,
    playlistId,
  ): Promise<ConnectorTrack[]> {
    const items = await paginate<AppleSongAttributes>(
      `/v1/me/library/playlists/${encodeURIComponent(playlistId)}/tracks?limit=100`,
      tokens,
    );

    return items
      .filter((item) => Boolean(item.attributes?.name))
      .map(mapSong);
  },

  async searchTrack(tokens, query, limit): Promise<ConnectorTrack[]> {
    const storefront = appleMusicConfig().storefront;
    const capped = Math.min(Math.max(limit, 1), 25);
    const response = await appleMusicRequest<AppleSearchResponse>(
      `/v1/catalog/${encodeURIComponent(storefront)}/search?term=${encodeURIComponent(
        query,
      )}&types=songs&limit=${capped}`,
      tokens,
    );

    return (response.results?.songs?.data ?? []).map(mapSong);
  },

  async createPlaylist(
    tokens,
    name,
    description,
    _accountId,
  ): Promise<ConnectorPlaylist> {
    const response = await appleMusicRequest<
      AppleList<ApplePlaylistAttributes>
    >("/v1/me/library/playlists", tokens, {
      method: "POST",
      body: JSON.stringify({
        attributes: {
          name,
          ...(description ? { description } : {}),
        },
      }),
    });

    const created = response.data?.[0];
    if (!created) {
      throw new ConnectorError(
        "UPSTREAM_ERROR",
        "Apple Music n'a pas renvoyé la playlist créée.",
      );
    }

    return {
      id: created.id,
      name: created.attributes?.name ?? name,
    };
  },

  async addTracks(tokens, playlistId, trackIds): Promise<void> {
    if (trackIds.length === 0) return;

    await appleMusicRequest(
      `/v1/me/library/playlists/${encodeURIComponent(playlistId)}/tracks`,
      tokens,
      {
        method: "POST",
        body: JSON.stringify({
          data: trackIds.map((id) => ({ id, type: "songs" })),
        }),
      },
    );
  },
};
