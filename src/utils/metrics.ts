import {
  BoundaryGap,
  ErrorAnalysisResult,
  KeyConfusion,
  KeystrokeEvent,
  LetterPairError,
  PauseStats,
  SecondSample,
  WordInputState,
} from '../types/typing';

/** Threshold in milliseconds above which a word-boundary gap counts as a pause */
export const PAUSE_THRESHOLD_MS = 250;

/**
 * Standard WPM: 5 characters = 1 word.
 */
export function calculateWpm(correctChars: number, durationMs: number): number {
  if (durationMs <= 0 || correctChars <= 0) return 0;
  const minutes = durationMs / 60000;
  return Math.round(correctChars / 5 / minutes);
}

/**
 * Raw WPM counts all typed characters regardless of correctness.
 */
export function calculateRawWpm(totalTypedChars: number, durationMs: number): number {
  if (durationMs <= 0 || totalTypedChars <= 0) return 0;
  const minutes = durationMs / 60000;
  return Math.round(totalTypedChars / 5 / minutes);
}

/**
 * Accuracy percentage over all typed keystrokes.
 */
export function calculateAccuracy(correctKeystrokes: number, totalKeystrokes: number): number {
  if (totalKeystrokes <= 0) return 100;
  return Math.max(0, Math.min(100, Math.round((correctKeystrokes / totalKeystrokes) * 100)));
}

/**
 * Builds per-second WPM samples and error counts from recorded keystrokes.
 * Partial final buckets (< 250ms) are excluded from consistency variation to avoid noise,
 * while still scaling reasonably if needed.
 */
export function buildSecondSamples(
  keystrokes: KeystrokeEvent[],
  totalDurationMs: number
): SecondSample[] {
  if (keystrokes.length === 0 || totalDurationMs <= 0) return [];

  const totalSeconds = Math.max(1, Math.ceil(totalDurationMs / 1000));
  const samples: SecondSample[] = [];

  for (let sec = 1; sec <= totalSeconds; sec++) {
    const startMs = (sec - 1) * 1000;
    const endMs = Math.min(sec * 1000, totalDurationMs);
    const bucketDurationMs = Math.max(250, endMs - startMs);

    const bucketEvents = keystrokes.filter(
      (k) => k.elapsedMs >= startMs && (sec === totalSeconds ? k.elapsedMs <= endMs : k.elapsedMs < endMs)
    );

    const correctCount = bucketEvents.filter((k) => k.isCorrect).length;
    const allCount = bucketEvents.length;
    const errorCount = bucketEvents.filter((k) => !k.isCorrect).length;

    const wpm = calculateWpm(correctCount, bucketDurationMs);
    const rawWpm = calculateRawWpm(allCount, bucketDurationMs);

    samples.push({
      second: sec,
      wpm,
      rawWpm,
      errorCount,
    });
  }

  return samples;
}

/**
 * Consistency score (0-100%) derived from the coefficient of variation (RSD)
 * of per-second WPM samples. Lower variation -> higher consistency.
 */
export function calculateConsistency(samples: SecondSample[]): number {
  if (samples.length <= 1) return samples.length === 1 ? 100 : 0;

  // Exclude a trailing partial-second zero/tiny dip if there are >= 3 samples
  const valid = samples.map((s) => s.wpm);
  const mean = valid.reduce((sum, v) => sum + v, 0) / valid.length;
  if (mean <= 0) return 0;

  const variance =
    valid.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / valid.length;
  const stdDev = Math.sqrt(variance);
  const cv = stdDev / mean;

  return Math.max(0, Math.min(100, Math.round((1 - Math.min(1, cv)) * 100)));
}

/**
 * Summarizes word-boundary pause metrics from recorded transitions.
 */
export function calculatePauseStats(gaps: BoundaryGap[]): PauseStats {
  if (gaps.length === 0) {
    return { pauseCount: 0, totalPauseMs: 0, avgGapMs: 0 };
  }

  const pauses = gaps.filter((g) => g.gapMs > PAUSE_THRESHOLD_MS);
  const totalPauseMs = Math.round(pauses.reduce((acc, g) => acc + g.gapMs, 0));
  const avgGapMs = Math.round(
    gaps.reduce((acc, g) => acc + g.gapMs, 0) / gaps.length
  );

  return {
    pauseCount: pauses.length,
    totalPauseMs,
    avgGapMs,
  };
}

/**
 * Computes the character stream index for the ghost caret at a given elapsed time
 * and target WPM (5 chars = 1 word).
 */
export function getGhostCharOffset(elapsedMs: number, targetPaceWpm: number): number {
  if (elapsedMs <= 0 || targetPaceWpm <= 0) return 0;
  const charsPerMs = (targetPaceWpm * 5) / 60000;
  return Math.floor(elapsedMs * charsPerMs);
}

/**
 * Determines whether the burst limiter warning should trigger because the user
 * is more than `thresholdChars` ahead of the ghost caret.
 */
export function isBurstLimitExceeded(
  userGlobalCharIndex: number,
  ghostCharIndex: number,
  thresholdChars: number,
  enabled: boolean
): boolean {
  if (!enabled) return false;
  return userGlobalCharIndex - ghostCharIndex > thresholdChars;
}

/**
 * Analyzes completed/typed words and keystrokes to:
 * 1. Detect adjacent letter transpositions (e.g., typing 'teh' for 'the', or in
 *    stop-on-error mode typing 'e' when 'h' is expected followed immediately by 'h'->'e').
 * 2. Count remaining non-transposition mistakes separately.
 * 3. Build top 10 missed target letter pairs (bigrams around each error).
 * 4. Build most-confused key pairs (expected -> typed) with g vs h highlighted.
 */
export function analyzeErrors(
  words: WordInputState[],
  keystrokes: KeystrokeEvent[]
): ErrorAnalysisResult {
  let transpositionCount = 0;
  let errorCount = 0;

  const pairCounts = new Map<string, number>();
  const confusionCounts = new Map<string, number>();

  const recordMissedPair = (word: string, index: number) => {
    const clean = word.toLowerCase();
    if (index >= 0 && index + 1 < clean.length) {
      const p = clean.slice(index, index + 2);
      if (/^[a-z]{2}$/.test(p)) {
        pairCounts.set(p, (pairCounts.get(p) ?? 0) + 1);
      }
    }
    if (index - 1 >= 0 && index < clean.length) {
      const p = clean.slice(index - 1, index + 1);
      if (/^[a-z]{2}$/.test(p)) {
        pairCounts.set(p, (pairCounts.get(p) ?? 0) + 1);
      }
    }
  };

  const recordConfusion = (expected: string, typed: string) => {
    if (!expected || !typed || expected === typed) return;
    const key = `${expected}\u2192${typed}`;
    confusionCounts.set(key, (confusionCounts.get(key) ?? 0) + 1);
  };

  // Detect transpositions from final word states (standard free-typing mode)
  // and track indices already accounted for as transpositions.
  const transposedPositionsByWord = new Map<number, Set<number>>();

  words.forEach((w, wordIdx) => {
    if (!w.typed) return;
    const target = w.target;
    const typed = w.typed;
    const used = new Set<number>();

    for (let i = 0; i < target.length - 1 && i < typed.length - 1; i++) {
      if (used.has(i)) continue;
      if (
        typed[i] !== target[i] &&
        typed[i + 1] !== target[i + 1] &&
        typed[i] === target[i + 1] &&
        typed[i + 1] === target[i] &&
        target[i] !== target[i + 1]
      ) {
        transpositionCount += 1;
        used.add(i);
        used.add(i + 1);
        recordMissedPair(target, i);
        recordConfusion(target[i], typed[i]);
        recordConfusion(target[i + 1], typed[i + 1]);
      }
    }

    transposedPositionsByWord.set(wordIdx, used);
  });

  // Also inspect raw keystroke stream to capture:
  // - Stop-on-error mistakes (where typed char didn't end up in w.typed)
  // - Stop-on-error anticipatory transpositions (typed target[i+1] at i, then corrected i, then typed target[i+1])
  // - Standard non-transposition errors
  const seenErrorKeystrokes = new Set<number>();

  for (let idx = 0; idx < keystrokes.length; idx++) {
    const k = keystrokes[idx];
    if (k.isCorrect || k.isSpace) continue;

    const word = words[k.wordIndex];
    const transposedSet = transposedPositionsByWord.get(k.wordIndex);
    if (transposedSet && transposedSet.has(k.charIndex) && !seenErrorKeystrokes.has(idx)) {
      // Check if the final word state already matched this position as a transposition
      const wTyped = word?.typed ?? '';
      if (wTyped[k.charIndex] === k.typed) {
        seenErrorKeystrokes.add(idx);
        continue;
      }
    }

    if (seenErrorKeystrokes.has(idx)) continue;

    // Check stop-on-error anticipatory transposition:
    // User at charIndex i typed expected=target[i+1] (error), then next keystroke at charIndex i is target[i] (correct)
    if (word && k.charIndex + 1 < word.target.length && !k.isExtra) {
      const nextTargetChar = word.target[k.charIndex + 1];
      const nextKs = keystrokes[idx + 1];
      if (
        k.typed === nextTargetChar &&
        nextTargetChar !== k.expected &&
        nextKs &&
        nextKs.wordIndex === k.wordIndex &&
        nextKs.charIndex === k.charIndex &&
        nextKs.isCorrect
      ) {
        transpositionCount += 1;
        seenErrorKeystrokes.add(idx);
        recordMissedPair(word.target, k.charIndex);
        recordConfusion(k.expected, k.typed);
        continue;
      }
    }

    // Standard substitution or extra char mistake
    errorCount += 1;
    seenErrorKeystrokes.add(idx);
    if (word) {
      recordMissedPair(word.target, Math.min(k.charIndex, word.target.length - 1));
    }
    if (!k.isExtra && k.expected) {
      recordConfusion(k.expected, k.typed);
    }
  }

  const missedPairs: LetterPairError[] = Array.from(pairCounts.entries())
    .map(([pair, count]) => ({ pair, count }))
    .sort((a, b) => b.count - a.count || a.pair.localeCompare(b.pair))
    .slice(0, 10);

  const confusedKeys: KeyConfusion[] = Array.from(confusionCounts.entries())
    .map(([key, count]) => {
      const [expected, typed] = key.split('\u2192');
      const lowerExp = expected.toLowerCase();
      const lowerTyp = typed.toLowerCase();
      const isGH =
        (lowerExp === 'g' && lowerTyp === 'h') ||
        (lowerExp === 'h' && lowerTyp === 'g');
      return { expected, typed, count, isGH };
    })
    .sort((a, b) => b.count - a.count || a.expected.localeCompare(b.expected));

  return {
    errorCount,
    transpositionCount,
    totalMistakes: errorCount + transpositionCount,
    missedPairs,
    confusedKeys,
  };
}
