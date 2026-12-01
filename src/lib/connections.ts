import type { PlatformConnection } from "@prisma/client";
import { db } from "@/lib/db";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { getConnector } from "@/lib/connectors/registry";
import type {
  ConnectorProfile,
  MusicConnector,
  OAuthTokens,
} from "@/lib/connectors/types";

export interface ActiveConnection {
  record: PlatformConnection;
  tokens: OAuthTokens;
  connector: MusicConnector;
}

function toTokens(record: PlatformConnection): OAuthTokens {
  return {
    accessToken: decryptSecret(record.accessToken),
    refreshToken: record.refreshToken
      ? decryptSecret(record.refreshToken)
      : undefined,
    expiresAt: record.expiresAt ?? undefined,
    scope: record.scope ?? undefined,
    accountId: record.providerAccountId,
  };
}

export async function upsertConnection(
  userId: string,
  platform: string,
  tokens: OAuthTokens,
  profile: ConnectorProfile,
): Promise<PlatformConnection> {
  const accessToken = encryptSecret(tokens.accessToken);
  const refreshToken = tokens.refreshToken
    ? encryptSecret(tokens.refreshToken)
    : null;

  return db.platformConnection.upsert({
    where: { userId_platform: { userId, platform } },
    create: {
      userId,
      platform,
      providerAccountId: profile.id,
      displayName: profile.name,
      accessToken,
      refreshToken,
      expiresAt: tokens.expiresAt ?? null,
      scope: tokens.scope ?? null,
    },
    update: {
      providerAccountId: profile.id,
      displayName: profile.name,
      accessToken,
      refreshToken,
      expiresAt: tokens.expiresAt ?? null,
      scope: tokens.scope ?? null,
    },
  });
}

/**
 * Loads a connection and transparently refreshes an expiring access token.
 */
export async function getActiveConnection(
  userId: string,
  platform: string,
): Promise<ActiveConnection | null> {
  const record = await db.platformConnection.findUnique({
    where: { userId_platform: { userId, platform } },
  });
  if (!record) return null;

  const connector = getConnector(platform);
  let tokens = toTokens(record);

  const expiresSoon =
    record.expiresAt !== null &&
    record.expiresAt.getTime() < Date.now() + 60_000;

  if (expiresSoon && tokens.refreshToken) {
    try {
      const refreshed = await connector.refresh(tokens);
      const updated = await db.platformConnection.update({
        where: { id: record.id },
        data: {
          accessToken: encryptSecret(refreshed.accessToken),
          refreshToken: refreshed.refreshToken
            ? encryptSecret(refreshed.refreshToken)
            : record.refreshToken,
          expiresAt: refreshed.expiresAt ?? record.expiresAt,
        },
      });
      tokens = { ...toTokens(updated), accountId: updated.providerAccountId };
      return { record: updated, tokens, connector };
    } catch {
      // Keep the existing token; the API call will surface a clear error.
    }
  }

  return { record, tokens, connector };
}

export function publicConnection(record: PlatformConnection) {
  return {
    platform: record.platform,
    displayName: record.displayName,
    providerAccountId: record.providerAccountId,
    connectedAt: record.createdAt.toISOString(),
    expiresAt: record.expiresAt?.toISOString() ?? null,
  };
}
