import { PLATFORMS, type PlatformId } from "@/lib/platforms";
import { appleMusicConnector } from "./apple-music";
import { deezerConnector } from "./deezer";
import { soundcloudConnector } from "./soundcloud";
import { spotifyConnector } from "./spotify";
import { tidalConnector } from "./tidal";
import { createUnavailableConnector } from "./unavailable";
import type { MusicConnector } from "./types";

const unsupported = new Map(
  PLATFORMS.filter(
    (platform) =>
      platform.id === "youtube-music" ||
      platform.id === "amazon-music" ||
      platform.id === "qobuz",
  ).map((platform) => [platform.id, createUnavailableConnector(platform)]),
);

const connectors: Record<PlatformId, MusicConnector> = {
  spotify: spotifyConnector,
  "apple-music": appleMusicConnector,
  "youtube-music": unsupported.get("youtube-music")!,
  deezer: deezerConnector,
  tidal: tidalConnector,
  "amazon-music": unsupported.get("amazon-music")!,
  soundcloud: soundcloudConnector,
  qobuz: unsupported.get("qobuz")!,
};

export function getConnector(id: string): MusicConnector {
  const connector = connectors[id as PlatformId];
  if (!connector) {
    throw new Error(`Unknown platform connector: ${id}`);
  }
  return connector;
}

export function connectorStatus(id: PlatformId) {
  return {
    configured: connectors[id].isConfigured(),
    requiresPkce: Boolean(connectors[id].requiresPkce),
  };
}

export type { MusicConnector } from "./types";
