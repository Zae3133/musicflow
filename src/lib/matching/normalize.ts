const VERSION_KEYWORDS: Array<{ tag: string; pattern: RegExp }> = [
  { tag: "remix", pattern: /\b(remix|rmx|rework|bootleg|flip)\b/i },
  { tag: "live", pattern: /\b(live|concert|en concert|unplugged|session)\b/i },
  { tag: "acoustic", pattern: /\b(acoustic|acoustique)\b/i },
  { tag: "instrumental", pattern: /\b(instrumental|instrumentale|karaoke|backing track)\b/i },
  { tag: "extended", pattern: /\b(extended|club mix|12"|long version)\b/i },
  { tag: "radio-edit", pattern: /\b(radio edit|radio version|single version|short version)\b/i },
  { tag: "sped-up", pattern: /\b(sped up|speed up|nightcore|accelerated)\b/i },
  { tag: "slowed", pattern: /\b(slowed|slowed \+ reverb|reverb)\b/i },
  { tag: "cover", pattern: /\b(cover|tribute)\b/i },
  { tag: "demo", pattern: /\b(demo|rough mix)\b/i },
  { tag: "remaster", pattern: /\b(remaster|remastered|remasterise|remasterisé)\b/i },
  { tag: "deluxe", pattern: /\b(deluxe|bonus track|anniversary edition)\b/i },
  { tag: "explicit", pattern: /\b(explicit|dirty|uncensored)\b/i },
  { tag: "clean", pattern: /\b(clean|censored|edited version)\b/i },
];

const FEAT_PATTERN = /\b(feat\.?|ft\.?|featuring|avec)\b/i;

export function stripDiacritics(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
}

export function normalizeText(value: string): string {
  return stripDiacritics(value)
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[’'`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(value: string): string[] {
  return normalizeText(value).split(" ").filter((token) => token.length > 0);
}

function removeFeaturing(value: string): string {
  return value.replace(
    new RegExp(`${FEAT_PATTERN.source}.*$`, "i"),
    " ",
  );
}

/** Removes version-specific segments (e.g. "(Live at Wembley)", "[Remix]"). */
export function coreTitle(title: string): string {
  const withoutFeat = removeFeaturing(title);
  const cleaned = withoutFeat.replace(/[([][^)\]]*[)\]]/g, " ");
  const normalized = normalizeText(cleaned);
  return normalized.length > 0 ? normalized : normalizeText(removeFeaturing(title));
}

export function extractVersionTags(title: string): Set<string> {
  const tags = new Set<string>();
  for (const { tag, pattern } of VERSION_KEYWORDS) {
    if (pattern.test(title)) tags.add(tag);
  }
  return tags;
}

export function primaryArtist(artist: string): string {
  return normalizeText(
    artist
      .split(/\s*(?:,|&|\/|;|\bfeat\.?\b|\bft\.?\b|\bfeaturing\b|\band\b|\bx\b)\s*/i)
      .filter(Boolean)[0] ?? artist,
  );
}

export function artistTokens(artist: string): string[] {
  return tokenize(
    artist
      .split(/\s*(?:,|&|\/|;|\bfeat\.?\b|\bft\.?\b|\bfeaturing\b|\band\b|\bx\b)\s*/i)
      .join(" "),
  );
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  let previous = new Array<number>(b.length + 1);
  let current = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) previous[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    current[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        current[j - 1]! + 1,
        previous[j]! + 1,
        previous[j - 1]! + cost,
      );
    }
    [previous, current] = [current, previous];
  }
  return previous[b.length]!;
}

export function levenshteinRatio(a: string, b: string): number {
  if (!a && !b) return 1;
  const longest = Math.max(a.length, b.length);
  if (longest === 0) return 1;
  return 1 - levenshtein(a, b) / longest;
}

/** Sørensen–Dice coefficient over unique tokens. */
export function tokenDice(a: string[], b: string[]): number {
  const setA = new Set(a);
  const setB = new Set(b);
  if (setA.size === 0 && setB.size === 0) return 1;
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  return (2 * intersection) / (setA.size + setB.size);
}

export function textSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  const dice = tokenDice(tokenize(a), tokenize(b));
  const lev = levenshteinRatio(a, b);
  return Math.max(dice, lev * 0.95);
}
