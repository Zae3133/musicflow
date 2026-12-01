import { describe, expect, it } from "vitest";
import {
  coreTitle,
  extractVersionTags,
  levenshtein,
  normalizeText,
  textSimilarity,
  tokenDice,
  tokenize,
} from "@/lib/matching/normalize";
import {
  AUTO_MATCH_THRESHOLD,
  pickBestMatch,
  REVIEW_THRESHOLD,
  scoreCandidate,
} from "@/lib/matching/engine";
import type { ConnectorTrack } from "@/lib/connectors/types";

function track(overrides: Partial<ConnectorTrack> = {}): ConnectorTrack {
  return {
    id: "1",
    title: "Blinding Lights",
    artist: "The Weeknd",
    album: "After Hours",
    duration: 200,
    explicit: false,
    ...overrides,
  };
}

describe("normalize", () => {
  it("strips diacritics and punctuation", () => {
    expect(normalizeText("Été — Café  &  Crème!")).toBe("ete cafe and creme");
  });

  it("tokenizes into normalized words", () => {
    expect(tokenize("Daft Punk — One More Time")).toEqual([
      "daft",
      "punk",
      "one",
      "more",
      "time",
    ]);
  });

  it("removes featuring and version segments from the core title", () => {
    expect(coreTitle("Blinding Lights (feat. Someone) [Live]")).toBe(
      "blinding lights",
    );
  });

  it("extracts version tags", () => {
    const tags = extractVersionTags("Song (Extended Club Mix) [Live]");
    expect(tags.has("extended")).toBe(true);
    expect(tags.has("live")).toBe(true);
  });

  it("computes levenshtein distance", () => {
    expect(levenshtein("kitten", "sitting")).toBe(3);
  });

  it("gives a perfect score to identical text", () => {
    expect(textSimilarity("daft punk", "daft punk")).toBe(1);
  });

  it("scores token dice for overlapping sets", () => {
    expect(tokenDice(["a", "b"], ["a", "b"])).toBe(1);
    expect(tokenDice(["a", "b"], ["b", "c"])).toBeCloseTo(0.5);
  });
});

describe("matching engine", () => {
  it("auto-matches an identical track", () => {
    const result = scoreCandidate(
      { title: "Blinding Lights", artist: "The Weeknd", album: "After Hours", duration: 200 },
      track(),
    );
    expect(result.score).toBeGreaterThanOrEqual(AUTO_MATCH_THRESHOLD);
    expect(result.status).toBe("MATCHED");
  });

  it("handles accents and punctuation", () => {
    const result = scoreCandidate(
      { title: "Déjà Vu", artist: "Beyoncé", duration: 240 },
      track({ title: "Deja Vu", artist: "Beyonce", duration: 240 }),
    );
    expect(result.status).toBe("MATCHED");
  });

  it("penalizes a remix against the original", () => {
    const original = scoreCandidate(
      { title: "Blinding Lights", artist: "The Weeknd", duration: 200 },
      track(),
    );
    const remix = scoreCandidate(
      { title: "Blinding Lights", artist: "The Weeknd", duration: 200 },
      track({ title: "Blinding Lights (Club Remix)", duration: 260 }),
    );
    expect(remix.score).toBeLessThan(original.score);
    expect(remix.breakdown.version).toBeLessThan(0.5);
  });

  it("rejects a different artist", () => {
    const result = scoreCandidate(
      { title: "Blinding Lights", artist: "The Weeknd", duration: 200 },
      track({ artist: "Complete Unknown", duration: 320 }),
    );
    expect(result.status).not.toBe("MATCHED");
    expect(result.score).toBeLessThan(AUTO_MATCH_THRESHOLD);
  });

  it("lowers confidence on a large duration gap", () => {
    const close = scoreCandidate(
      { title: "Song", artist: "Artist", duration: 180 },
      track({ title: "Song", artist: "Artist", duration: 183 }),
    );
    const far = scoreCandidate(
      { title: "Song", artist: "Artist", duration: 180 },
      track({ title: "Song", artist: "Artist", duration: 400 }),
    );
    expect(far.breakdown.duration).toBeLessThan(close.breakdown.duration);
    expect(far.score).toBeLessThan(close.score);
  });

  it("applies an explicit/clean penalty", () => {
    const same = scoreCandidate(
      { title: "Song", artist: "Artist", explicit: false },
      track({ title: "Song", artist: "Artist", explicit: false }),
    );
    const mismatch = scoreCandidate(
      { title: "Song", artist: "Artist", explicit: false },
      track({ title: "Song", artist: "Artist", explicit: true }),
    );
    expect(mismatch.score).toBeLessThan(same.score);
  });

  it("trusts an exact ISRC", () => {
    const result = scoreCandidate(
      { title: "Different Title", artist: "Other", isrc: "FRUM71700001" },
      track({ title: "Some Title", artist: "Someone", isrc: "FRUM71700001" }),
    );
    expect(result.score).toBeGreaterThanOrEqual(98);
  });

  it("returns NEEDS_REVIEW when the artist is uncertain", () => {
    const result = scoreCandidate(
      { title: "Blinding Lights", artist: "The Weeknd", album: "After Hours", duration: 200 },
      track({ title: "Blinding Light", artist: "Unknown Artist", album: "After Hour", duration: 205 }),
    );
    expect(result.score).toBeGreaterThanOrEqual(REVIEW_THRESHOLD);
    expect(result.score).toBeLessThan(AUTO_MATCH_THRESHOLD);
  });

  it("picks the best candidate among several", () => {
    const result = pickBestMatch(
      { title: "One More Time", artist: "Daft Punk", duration: 320 },
      [
        track({ id: "wrong", title: "One More Night", artist: "Phil Collins", duration: 210 }),
        track({ id: "right", title: "One More Time", artist: "Daft Punk", duration: 320 }),
        track({ id: "remix", title: "One More Time (Remix)", artist: "Daft Punk", duration: 400 }),
      ],
    );
    expect(result.best?.candidate.id).toBe("right");
    expect(result.best?.status).toBe("MATCHED");
  });

  it("returns NOT_FOUND with no candidates", () => {
    const result = pickBestMatch(
      { title: "Unknown", artist: "Unknown" },
      [],
    );
    expect(result.best).toBeNull();
    expect(result.status).toBe("NOT_FOUND");
  });
});
