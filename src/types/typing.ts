/**
 * Core domain types for AheadType read-ahead typing trainer.
 */

export type TestMode = 'timed' | 'words';
export type TimedDuration = 30 | 60 | 120;
export type WordCountTarget = 10 | 25 | 50;
export type DrillSource = 'english' | 'weakSpots' | 'custom' | 'code';

export type MaskStyle = 'blur' | 'block' | 'invisible';
export type LookAheadDepth = 0 | 1 | 2 | 3;
export type FontSizeOption = 'sm' | 'md' | 'lg';

export interface AppSettings {
  readAheadEnabled: boolean;
  maskStyle: MaskStyle;
  lookAheadDepth: LookAheadDepth;
  targetPaceWpm: number;
  burstLimiterEnabled: boolean;
  burstLimiterChars: number;
  stopOnError: boolean;
  fontSize: FontSizeOption;
}

export interface TestConfig {
  mode: TestMode;
  timedDuration: TimedDuration;
  wordCount: WordCountTarget;
  drillSource: DrillSource;
  customDrillInput: string;
}

export interface KeystrokeEvent {
  /** Milliseconds since the first keystroke of the session */
  elapsedMs: number;
  /** High-resolution timestamp from performance.now() */
  timestampMs: number;
  wordIndex: number;
  charIndex: number;
  expected: string;
  typed: string;
  isCorrect: boolean;
  isExtra: boolean;
  isSpace: boolean;
}

export interface WordInputState {
  target: string;
  typed: string;
  completed: boolean;
  /** Timestamp of the final non-space character typed in this word before moving on */
  lastLetterTs: number | null;
  /** Timestamp of the first character typed in this word */
  firstLetterTs: number | null;
}

export interface BoundaryGap {
  fromWordIndex: number;
  fromWord: string;
  toWord: string;
  gapMs: number;
  isPause: boolean;
}

export interface SecondSample {
  second: number;
  wpm: number;
  rawWpm: number;
  errorCount: number;
}

export interface LetterPairError {
  pair: string;
  count: number;
}

export interface KeyConfusion {
  expected: string;
  typed: string;
  count: number;
  isGH: boolean;
}

export interface ErrorAnalysisResult {
  /** Mistakes excluding detected adjacent transpositions */
  errorCount: number;
  /** Adjacent swapped character pairs */
  transpositionCount: number;
  /** Total mistakes (errorCount + transpositionCount) */
  totalMistakes: number;
  /** Top missed 2-letter target sequences */
  missedPairs: LetterPairError[];
  /** Most confused expected -> typed key pairs */
  confusedKeys: KeyConfusion[];
}

export interface PauseStats {
  pauseCount: number;
  totalPauseMs: number;
  avgGapMs: number;
}

export interface SessionResult {
  id: string;
  timestamp: number;
  mode: TestMode;
  targetValue: number;
  drillSource: DrillSource;
  readAheadEnabled: boolean;
  lookAheadDepth: LookAheadDepth;
  maskStyle: MaskStyle;
  durationMs: number;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  correctChars: number;
  totalChars: number;
  errorCount: number;
  transpositionCount: number;
  totalMistakes: number;
  peekCount: number;
  pauseCount: number;
  totalPauseMs: number;
  avgGapMs: number;
  boundaryGaps: BoundaryGap[];
  secondSamples: SecondSample[];
  missedPairs: LetterPairError[];
  confusedKeys: KeyConfusion[];
}

export interface CumulativeErrorProfile {
  missedPairs: Record<string, number>;
  confusedKeys: Record<string, number>;
}
