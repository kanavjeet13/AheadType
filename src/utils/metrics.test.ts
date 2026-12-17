import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeErrors,
  buildSecondSamples,
  calculateAccuracy,
  calculateConsistency,
  calculatePauseStats,
  calculateRawWpm,
  calculateWpm,
  getGhostCharOffset,
  isBurstLimitExceeded,
} from './metrics';
import { KeystrokeEvent, WordInputState } from '../types/typing';

test('WPM and raw WPM calculations use 5-char word standard', () => {
  // 300 chars in 60 seconds = 60 WPM
  assert.equal(calculateWpm(300, 60000), 60);
  // 450 chars in 60 seconds = 90 raw WPM
  assert.equal(calculateRawWpm(450, 60000), 90);
  assert.equal(calculateWpm(0, 60000), 0);
});

test('Accuracy calculation bounds cleanly between 0 and 100', () => {
  assert.equal(calculateAccuracy(95, 100), 95);
  assert.equal(calculateAccuracy(0, 0), 100);
});

test('Consistency reflects per-second speed variation', () => {
  const steady = [
    { second: 1, wpm: 70, rawWpm: 70, errorCount: 0 },
    { second: 2, wpm: 70, rawWpm: 70, errorCount: 0 },
    { second: 3, wpm: 70, rawWpm: 70, errorCount: 0 },
  ];
  assert.equal(calculateConsistency(steady), 100);

  const erratic = [
    { second: 1, wpm: 120, rawWpm: 120, errorCount: 0 },
    { second: 2, wpm: 20, rawWpm: 20, errorCount: 2 },
    { second: 3, wpm: 110, rawWpm: 110, errorCount: 0 },
  ];
  assert.ok(calculateConsistency(erratic) < 60);
});

test('Pause stats count gaps > 250ms and compute total & average', () => {
  const gaps = [
    { fromWordIndex: 0, fromWord: 'the', toWord: 'quick', gapMs: 180, isPause: false },
    { fromWordIndex: 1, fromWord: 'quick', toWord: 'brown', gapMs: 400, isPause: true },
    { fromWordIndex: 2, fromWord: 'brown', toWord: 'fox', gapMs: 320, isPause: true },
  ];
  const stats = calculatePauseStats(gaps);
  assert.equal(stats.pauseCount, 2);
  assert.equal(stats.totalPauseMs, 720);
  assert.equal(stats.avgGapMs, 300);
});

test('Ghost caret offset and burst limiter math', () => {
  // 60 WPM = 5 chars/sec -> at 4000ms = 20 chars
  assert.equal(getGhostCharOffset(4000, 60), 20);
  assert.equal(isBurstLimitExceeded(32, 20, 10, true), true);
  assert.equal(isBurstLimitExceeded(28, 20, 10, true), false);
  assert.equal(isBurstLimitExceeded(35, 20, 10, false), false);
});

test('analyzeErrors separates transpositions from substitutions and highlights g vs h', () => {
  const words: WordInputState[] = [
    { target: 'the', typed: 'teh', completed: true, firstLetterTs: 0, lastLetterTs: 200 },
    { target: 'high', typed: 'higg', completed: true, firstLetterTs: 300, lastLetterTs: 500 },
  ];
  const keystrokes: KeystrokeEvent[] = [
    // 'the' -> 'teh' (transposition of h/e)
    { elapsedMs: 100, timestampMs: 100, wordIndex: 0, charIndex: 0, expected: 't', typed: 't', isCorrect: true, isExtra: false, isSpace: false },
    { elapsedMs: 150, timestampMs: 150, wordIndex: 0, charIndex: 1, expected: 'h', typed: 'e', isCorrect: false, isExtra: false, isSpace: false },
    { elapsedMs: 200, timestampMs: 200, wordIndex: 0, charIndex: 2, expected: 'e', typed: 'h', isCorrect: false, isExtra: false, isSpace: false },
    // 'high' -> 'higg' (g typed instead of h at index 3)
    { elapsedMs: 300, timestampMs: 300, wordIndex: 1, charIndex: 0, expected: 'h', typed: 'h', isCorrect: true, isExtra: false, isSpace: false },
    { elapsedMs: 350, timestampMs: 350, wordIndex: 1, charIndex: 1, expected: 'i', typed: 'i', isCorrect: true, isExtra: false, isSpace: false },
    { elapsedMs: 400, timestampMs: 400, wordIndex: 1, charIndex: 2, expected: 'g', typed: 'g', isCorrect: true, isExtra: false, isSpace: false },
    { elapsedMs: 450, timestampMs: 450, wordIndex: 1, charIndex: 3, expected: 'h', typed: 'g', isCorrect: false, isExtra: false, isSpace: false },
  ];

  const analysis = analyzeErrors(words, keystrokes);
  assert.equal(analysis.transpositionCount, 1);
  assert.equal(analysis.errorCount, 1);
  assert.equal(analysis.totalMistakes, 2);

  const ghConfusion = analysis.confusedKeys.find((c) => c.isGH);
  assert.ok(ghConfusion, 'Expected g/h confusion to be flagged with isGH');
  assert.equal(ghConfusion?.expected, 'h');
  assert.equal(ghConfusion?.typed, 'g');
  assert.equal(ghConfusion?.count, 1);
});

test('analyzeErrors detects anticipatory transposition in stop-on-error mode', () => {
  const words: WordInputState[] = [
    { target: 'word', typed: 'word', completed: true, firstLetterTs: 0, lastLetterTs: 400 },
  ];
  const keystrokes: KeystrokeEvent[] = [
    { elapsedMs: 100, timestampMs: 100, wordIndex: 0, charIndex: 0, expected: 'w', typed: 'w', isCorrect: true, isExtra: false, isSpace: false },
    // At index 1 ('o'), typed 'r' (next letter) then corrected with 'o'
    { elapsedMs: 180, timestampMs: 180, wordIndex: 0, charIndex: 1, expected: 'o', typed: 'r', isCorrect: false, isExtra: false, isSpace: false },
    { elapsedMs: 250, timestampMs: 250, wordIndex: 0, charIndex: 1, expected: 'o', typed: 'o', isCorrect: true, isExtra: false, isSpace: false },
    { elapsedMs: 320, timestampMs: 320, wordIndex: 0, charIndex: 2, expected: 'r', typed: 'r', isCorrect: true, isExtra: false, isSpace: false },
    { elapsedMs: 400, timestampMs: 400, wordIndex: 0, charIndex: 3, expected: 'd', typed: 'd', isCorrect: true, isExtra: false, isSpace: false },
  ];

  const analysis = analyzeErrors(words, keystrokes);
  assert.equal(analysis.transpositionCount, 1);
  assert.equal(analysis.errorCount, 0);
});

test('buildSecondSamples buckets keystrokes per second with error counts', () => {
  const keystrokes: KeystrokeEvent[] = [
    { elapsedMs: 200, timestampMs: 200, wordIndex: 0, charIndex: 0, expected: 'a', typed: 'a', isCorrect: true, isExtra: false, isSpace: false },
    { elapsedMs: 500, timestampMs: 500, wordIndex: 0, charIndex: 1, expected: 'b', typed: 'x', isCorrect: false, isExtra: false, isSpace: false },
    { elapsedMs: 1400, timestampMs: 1400, wordIndex: 0, charIndex: 2, expected: 'c', typed: 'c', isCorrect: true, isExtra: false, isSpace: false },
  ];
  const samples = buildSecondSamples(keystrokes, 2000);
  assert.equal(samples.length, 2);
  assert.equal(samples[0].errorCount, 1);
  assert.equal(samples[1].errorCount, 0);
});
