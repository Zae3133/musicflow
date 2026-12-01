import type { ConnectorTrack } from "@/lib/connectors/types";
import {
  artistTokens,
  coreTitle,
  extractVersionTags,
  levenshteinRatio,
  normalizeText,
  primaryArtist,
  textSimilarity,
  tokenDice,
} from "./normalize";

export type MatchStatus = "MATCHED" | "NEEDS_REVIEW" | "NOT_FOUND";

export interface SourceTrack {
  title: string;
  artist: string;
  album?: string;
  duration?: number;
  explicit?: boolean;
  isrc?: string;
}

export interface CandidateScore {
  candidate: ConnectorTrack;
  score: number;
  breakdown: {
    title: number;
    artist: number;
    album: number;
    duration: number;
    version: number;
  };
  status: MatchStatus;
}

export const AUTO_MATCH_THRESHOLD = 75;
export const REVIEW_THRESHOLD = 55;

export const WEIGHTS = {
  title: 0.48,
  artist: 0.26,
  album: 0.1,
  duration: 0.1,
  version: 0.06,
} as const;

function artistSimilarity(source: string, candidate: string): number {
  const full = Math.max(
    textSimilarity(normalizeText(source), normalizeText(candidate)),
    tokenDice(artistTokens(source), artistTokens(candidate)),
  );
  const primary = levenshteinRatio(primaryArtist(source), primaryArtist(candidate));
  return Math.max(full, primary * 0.98);
}

function durationSimilarity(a?: number, b?: number): number {
  if (!a || !b) return 0.55;
  const diff = Math.abs(a - b);
  if (diff <= 2) return 1;
  if (diff <= 5) return 0.88;
  if (diff <= 10) return 0.68;
  if (diff <= 20) return 0.4;
  if (diff <= 40) return 0.2;
  return 0.05;
}

function albumSimilarity(a?: string, b?: string): number {
  if (!a || !b) return 0.55;
  return Math.max(
    textSimilarity(normalizeText(a), normalizeText(b)),
    tokenDice(normalizeText(a).split(" "), normalizeText(b).split(" ")),
  );
}

function versionSimilarity(a: Set<string>, b: Set<string>): number {
  const aEmpty = a.size === 0;
  const bEmpty = b.size === 0;
  if (aEmpty && bEmpty) return 1;
  if (aEmpty || bEmpty) return 0.45;

  let shared = 0;
  for (const tag of a) if (b.has(tag)) shared += 1;
  if (shared === 0) return 0.15;
  return shared / Math.max(a.size, b.size);
}

/**
 * Scores how likely `candidate` is the same recording as `source`.
 * Deterministic, explainable, and unit-tested.
 */
export function scoreCandidate(
  source: SourceTrack,
  candidate: ConnectorTrack,
): CandidateScore {
  const sourceCore = coreTitle(source.title);
  const candidateCore = coreTitle(candidate.title);

  const title = Math.max(
    textSimilarity(sourceCore, candidateCore),
    tokenDice(sourceCore.split(" "), candidateCore.split(" ")),
  );
  const artist = artistSimilarity(source.artist, candidate.artist);
  const album = albumSimilarity(source.album, candidate.album);
  const duration = durationSimilarity(source.duration, candidate.duration);
  const version = versionSimilarity(
    extractVersionTags(source.title),
    extractVersionTags(candidate.title),
  );

  const breakdown = { title, artist, album, duration, version };
  let weighted =
    title * WEIGHTS.title +
    artist * WEIGHTS.artist +
    album * WEIGHTS.album +
    duration * WEIGHTS.duration +
    version * WEIGHTS.version;

  // Exact ISRC is a strong, legally meaningful identity signal.
  if (source.isrc && candidate.isrc && source.isrc === candidate.isrc) {
    weighted = Math.max(weighted, 0.985);
  }

  // Explicit/clean mismatch matters to listeners.
  if (
    typeof source.explicit === "boolean" &&
    typeof candidate.explicit === "boolean" &&
    source.explicit !== candidate.explicit
  ) {
    weighted -= 0.05;
  }

  const score = Math.max(0, Math.min(100, Math.round(weighted * 100)));
  const status: MatchStatus =
    score >= AUTO_MATCH_THRESHOLD
      ? "MATCHED"
      : score >= REVIEW_THRESHOLD
        ? "NEEDS_REVIEW"
        : "NOT_FOUND";

  return { candidate, score, breakdown, status };
}

export interface BestMatch {
  best: CandidateScore | null;
  alternatives: CandidateScore[];
  status: MatchStatus;
}

export function pickBestMatch(
  source: SourceTrack,
  candidates: ConnectorTrack[],
  limit = 5,
): BestMatch {
  const scored = candidates
    .map((candidate) => scoreCandidate(source, candidate))
    .sort((a, b) => b.score - a.score);

  // Discard hopeless candidates so the review UI stays clean.
  const viable = scored.filter(
    (entry) => entry.breakdown.title >= 0.35 || entry.score >= 55,
  );
  const pool = viable.length > 0 ? viable : scored;
  const best = pool[0] ?? null;

  return {
    best,
    alternatives: pool.slice(1, limit),
    status: best ? best.status : "NOT_FOUND",
  };
}
