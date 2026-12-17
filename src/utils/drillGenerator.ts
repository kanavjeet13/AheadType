import {
  C_CODE_SNIPPETS,
  COMMON_ENGLISH_WORDS,
  GH_HEAVY_WORDS,
} from '../data/wordLists';
import { CumulativeErrorProfile, DrillSource } from '../types/typing';

/**
 * Deterministic-friendly Fisher-Yates shuffle.
 */
export function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Extracts top N weak letter pairs from cumulative error profile.
 */
export function getTopWeakPairs(
  profile: CumulativeErrorProfile,
  limit = 8
): string[] {
  return Object.entries(profile.missedPairs)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([pair]) => pair);
}

/**
 * Builds a drill word list targeting the user's most-missed letter pairs
 * and g/h-heavy words.
 */
export function generateWeakSpotWords(
  count: number,
  profile: CumulativeErrorProfile,
  rng: () => number = Math.random
): { words: string[]; targetedPairs: string[] } {
  const weakPairs = getTopWeakPairs(profile, 6);
  const fullPool = Array.from(new Set([...COMMON_ENGLISH_WORDS, ...GH_HEAVY_WORDS]));

  const pairMatchedWords =
    weakPairs.length > 0
      ? fullPool.filter((w) => weakPairs.some((pair) => w.toLowerCase().includes(pair)))
      : [];

  // Always blend g/h-heavy words with user's specific weak-pair matches
  const weightedPool = [
    ...pairMatchedWords,
    ...pairMatchedWords,
    ...GH_HEAVY_WORDS,
  ];

  const uniqueSource = weightedPool.length > 0 ? weightedPool : GH_HEAVY_WORDS;
  const result: string[] = [];

  while (result.length < count) {
    const batch = shuffleArray(uniqueSource, rng);
    for (const word of batch) {
      if (result.length >= count) break;
      // Avoid immediate duplicate back-to-back word
      if (result[result.length - 1] !== word) {
        result.push(word);
      }
    }
  }

  const targetedPairs = weakPairs.length > 0 ? weakPairs : ['gh', 'ht', 'th'];
  return { words: result, targetedPairs };
}

/**
 * Parses user-pasted custom words or 2-letter pairs into a playable drill list.
 * Tokens of length 2 (when dictionary matches exist) expand into words containing
 * that pair, while full words are included directly.
 */
export function generateCustomDrillWords(
  rawInput: string,
  count: number,
  rng: () => number = Math.random
): string[] {
  const tokens = rawInput
    .split(/[\s,;|\n\r]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  if (tokens.length === 0) {
    return generateStandardWords(count, rng);
  }

  const fullPool = Array.from(new Set([...COMMON_ENGLISH_WORDS, ...GH_HEAVY_WORDS]));
  const expanded: string[] = [];

  for (const token of tokens) {
    const lower = token.toLowerCase();
    if (lower.length === 2 && /^[a-z]{2}$/.test(lower)) {
      const matches = fullPool.filter((w) => w.includes(lower));
      if (matches.length > 0) {
        expanded.push(...matches.slice(0, 12));
      } else {
        expanded.push(token);
      }
    } else {
      expanded.push(token);
    }
  }

  const source = expanded.length > 0 ? expanded : tokens;
  const result: string[] = [];

  while (result.length < count) {
    const batch = shuffleArray(source, rng);
    for (const w of batch) {
      if (result.length >= count) break;
      if (source.length > 1 && result[result.length - 1] === w) continue;
      result.push(w);
    }
  }

  return result;
}

/**
 * Generates standard common English word list of `count` words without consecutive repeats.
 */
export function generateStandardWords(
  count: number,
  rng: () => number = Math.random
): string[] {
  const result: string[] = [];
  while (result.length < count) {
    const batch = shuffleArray(COMMON_ENGLISH_WORDS, rng);
    for (const w of batch) {
      if (result.length >= count) break;
      if (result[result.length - 1] !== w) {
        result.push(w);
      }
    }
  }
  return result;
}

/**
 * Generates space-separated C code tokens from curated C snippets
 * containing brackets, semicolons, pointers, and operators.
 */
export function generateCodeWords(
  count: number,
  rng: () => number = Math.random
): string[] {
  const result: string[] = [];
  while (result.length < count) {
    const snippets = shuffleArray(C_CODE_SNIPPETS, rng);
    for (const snippet of snippets) {
      const tokens = snippet.split(/\s+/).filter(Boolean);
      for (const tok of tokens) {
        if (result.length >= count) break;
        result.push(tok);
      }
      if (result.length >= count) break;
    }
  }
  return result;
}

/**
 * Unified drill generator entry point.
 */
export function generateDrillWords(params: {
  source: DrillSource;
  count: number;
  profile: CumulativeErrorProfile;
  customInput: string;
  rng?: () => number;
}): { words: string[]; targetedPairs: string[] } {
  const { source, count, profile, customInput, rng = Math.random } = params;

  switch (source) {
    case 'weakSpots':
      return generateWeakSpotWords(count, profile, rng);
    case 'custom':
      return {
        words: generateCustomDrillWords(customInput, count, rng),
        targetedPairs: [],
      };
    case 'code':
      return {
        words: generateCodeWords(count, rng),
        targetedPairs: [],
      };
    case 'english':
    default:
      return {
        words: generateStandardWords(count, rng),
        targetedPairs: [],
      };
  }
}
