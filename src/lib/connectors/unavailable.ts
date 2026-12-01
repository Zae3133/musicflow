import type { PlatformId, PlatformMeta } from "@/lib/platforms";
import {
  ConnectorError,
  type MusicConnector,
} from "./types";

/**
 * A connector for platforms whose public API cannot support real transfers.
 * Every operation throws an explicit, user-facing limitation instead of
 * pretending to succeed. This keeps the product honest.
 */
export function createUnavailableConnector(meta: PlatformMeta): MusicConnector {
  const fail = (): never => {
    throw new ConnectorError(
      "PLATFORM_UNSUPPORTED",
      meta.limitation ??
        `${meta.name} n'est pas disponible via une API publique officielle.`,
    );
  };

  return {
    id: meta.id as PlatformId,
    isConfigured: () => false,
    getAuthorizeUrl: fail,
    exchangeCode: fail,
    refresh: fail,
    getProfile: fail,
    listPlaylists: fail,
    getPlaylistTracks: fail,
    searchTrack: fail,
    createPlaylist: fail,
    addTracks: fail,
  } as MusicConnector;
}
