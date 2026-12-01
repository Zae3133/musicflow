import type { PlatformId } from "@/lib/platforms";

export interface OAuthTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: Date;
  scope?: string;
  tokenType?: string;
  /** Provider account id, hydrated from the stored connection. */
  accountId?: string;
}

export interface ConnectorProfile {
  id: string;
  name: string;
  avatarUrl?: string;
}

export interface ConnectorTrack {
  id: string;
  title: string;
  artist: string;
  album?: string;
  duration?: number;
  explicit?: boolean;
  isrc?: string;
  artworkUrl?: string;
  url?: string;
}

export interface ConnectorPlaylist {
  id: string;
  name: string;
  description?: string;
  trackCount?: number;
  owner?: string;
  artworkUrl?: string;
}

export interface AuthorizeParams {
  state: string;
  redirectUri: string;
  /** S256 PKCE challenge (not the verifier). */
  codeChallenge?: string;
}

export class ConnectorError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export interface MusicConnector {
  readonly id: PlatformId;
  /** True when all required credentials are present in the environment. */
  isConfigured(): boolean;
  requiresPkce?: boolean;
  getAuthorizeUrl(params: AuthorizeParams): string;
  exchangeCode(
    code: string,
    redirectUri: string,
    codeVerifier?: string,
  ): Promise<OAuthTokens>;
  refresh(tokens: OAuthTokens): Promise<OAuthTokens>;
  getProfile(tokens: OAuthTokens): Promise<ConnectorProfile>;
  listPlaylists(tokens: OAuthTokens): Promise<ConnectorPlaylist[]>;
  getPlaylistTracks(
    tokens: OAuthTokens,
    playlistId: string,
  ): Promise<ConnectorTrack[]>;
  searchTrack(
    tokens: OAuthTokens | null,
    query: string,
    limit: number,
  ): Promise<ConnectorTrack[]>;
  createPlaylist(
    tokens: OAuthTokens,
    name: string,
    description: string | undefined,
    accountId: string,
  ): Promise<ConnectorPlaylist>;
  addTracks(
    tokens: OAuthTokens,
    playlistId: string,
    trackIds: string[],
  ): Promise<void>;
}
