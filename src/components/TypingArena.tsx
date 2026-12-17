import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppSettings,
  BoundaryGap,
  KeystrokeEvent,
  SessionResult,
  TestConfig,
  WordInputState,
} from '../types/typing';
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
  PAUSE_THRESHOLD_MS,
} from '../utils/metrics';
import { generateStandardWords } from '../utils/drillGenerator';
import { AlertTriangle, Eye, PauseCircle, RotateCcw } from 'lucide-react';

interface TypingArenaProps {
  initialWords: string[];
  targetedPairs: string[];
  config: TestConfig;
  settings: AppSettings;
  onComplete: (result: SessionResult) => void;
  onRestart: () => void;
  isModalOpen: boolean;
  sessionKey: number;
}

const FONT_SIZE_CLASSES = {
  sm: { text: 'text-[17px] sm:text-[22px] leading-[1.75]', caretH: 'h-[22px] sm:h-[28px]' },
  md: { text: 'text-[19px] sm:text-[26px] leading-[1.75]', caretH: 'h-[25px] sm:h-[34px]' },
  lg: { text: 'text-[22px] sm:text-[32px] leading-[1.72]', caretH: 'h-[28px] sm:h-[40px]' },
};

export const TypingArena: React.FC<TypingArenaProps> = ({
  initialWords,
  targetedPairs,
  config,
  settings,
  onComplete,
  onRestart,
  isModalOpen,
  sessionKey,
}) => {
  const [words, setWords] = useState<WordInputState[]>(() =>
    initialWords.map((w) => ({
      target: w,
      typed: '',
      completed: false,
      firstLetterTs: null,
      lastLetterTs: null,
    }))
  );
  const [currentWordIndex, setCurrentWordIndex] = useState(0);
  const [status, setStatus] = useState<'idle' | 'running' | 'finished'>('idle');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [isPeeking, setIsPeeking] = useState(false);
  const [peekCount, setPeekCount] = useState(0);
  const [pauseCount, setPauseCount] = useState(0);
  const [lastGapMs, setLastGapMs] = useState<number | null>(null);
  const [tabArmed, setTabArmed] = useState(false);
  const [isFocused, setIsFocused] = useState(true);
  const [stopErrorFlash, setStopErrorFlash] = useState(false);
  const [containerWidth, setContainerWidth] = useState(920);
  const [charWidth, setCharWidth] = useState(15.6);

  // Refs for accurate high-res timing and keystroke logging without stale closures
  const startTimeRef = useRef<number | null>(null);
  const keystrokesRef = useRef<KeystrokeEvent[]>([]);
  const boundaryGapsRef = useRef<BoundaryGap[]>([]);
  const recordedGapIndicesRef = useRef<Set<number>>(new Set());
  const shiftUsedForCharRef = useRef<boolean>(false);
  const tabTimerRef = useRef<number | null>(null);
  const finishedRef = useRef<boolean>(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLSpanElement>(null);

  // Reset state whenever sessionKey or initialWords changes
  useEffect(() => {
    setWords(
      initialWords.map((w) => ({
        target: w,
        typed: '',
        completed: false,
        firstLetterTs: null,
        lastLetterTs: null,
      }))
    );
    setCurrentWordIndex(0);
    setStatus('idle');
    setElapsedMs(0);
    setIsPeeking(false);
    setPeekCount(0);
    setPauseCount(0);
    setLastGapMs(null);
    setTabArmed(false);
    setStopErrorFlash(false);
    startTimeRef.current = null;
    keystrokesRef.current = [];
    boundaryGapsRef.current = [];
    recordedGapIndicesRef.current = new Set();
    shiftUsedForCharRef.current = false;
    finishedRef.current = false;

    if (!isModalOpen) {
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [initialWords, sessionKey]);

  // Keep typing input focused when modals close
  useEffect(() => {
    if (!isModalOpen && status !== 'finished') {
      inputRef.current?.focus();
    }
  }, [isModalOpen, status]);

  // Measure monospace character width & container width for exact 3-line wrapping
  useEffect(() => {
    const updateMeasurements = () => {
      if (stageRef.current) {
        setContainerWidth(stageRef.current.clientWidth);
      }
      if (probeRef.current) {
        const rect = probeRef.current.getBoundingClientRect();
        if (rect.width > 0) {
          setCharWidth(rect.width / 20);
        }
      }
    };

    updateMeasurements();
    let cancelled = false;
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) updateMeasurements();
      });
    }
    const observer = new ResizeObserver(updateMeasurements);
    if (stageRef.current) observer.observe(stageRef.current);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [settings.fontSize]);

  // Finalize and emit SessionResult
  const finalizeSession = useCallback(
    (finalWords: WordInputState[], finalDurationMs: number, finalPeekCount: number) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setStatus('finished');

      const strokes = keystrokesRef.current;
      const gaps = boundaryGapsRef.current;

      // Correct characters across typed words (plus spaces between completed words)
      let correctChars = 0;
      let totalChars = 0;
      finalWords.forEach((w, idx) => {
        if (!w.typed && idx > currentWordIndex) return;
        const len = Math.max(w.typed.length, w.completed ? w.target.length : w.typed.length);
        for (let i = 0; i < w.typed.length; i++) {
          totalChars += 1;
          if (i < w.target.length && w.typed[i] === w.target[i]) {
            correctChars += 1;
          }
        }
        if (w.completed) {
          correctChars += 1; // space
          totalChars += 1;
        } else if (len === 0 && idx < currentWordIndex) {
          totalChars += 1;
        }
      });

      const correctKeystrokes = strokes.filter((k) => k.isCorrect).length;
      const totalKeystrokes = strokes.length;

      const safeDuration = Math.max(finalDurationMs, 250);
      const wpm = calculateWpm(correctChars, safeDuration);
      const rawWpm = calculateRawWpm(totalChars, safeDuration);
      const accuracy = calculateAccuracy(correctKeystrokes, totalKeystrokes);
      const secondSamples = buildSecondSamples(strokes, safeDuration);
      const consistency = calculateConsistency(secondSamples);
      const pauseStats = calculatePauseStats(gaps);
      const errorAnalysis = analyzeErrors(finalWords, strokes);

      const result: SessionResult = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        timestamp: Date.now(),
        mode: config.mode,
        targetValue:
          config.mode === 'timed' ? config.timedDuration : config.wordCount,
        drillSource: config.drillSource,
        readAheadEnabled: settings.readAheadEnabled,
        lookAheadDepth: settings.lookAheadDepth,
        maskStyle: settings.maskStyle,
        durationMs: Math.round(safeDuration),
        wpm,
        rawWpm,
        accuracy,
        consistency,
        correctChars,
        totalChars,
        errorCount: errorAnalysis.errorCount,
        transpositionCount: errorAnalysis.transpositionCount,
        totalMistakes: errorAnalysis.totalMistakes,
        peekCount: finalPeekCount,
        pauseCount: pauseStats.pauseCount,
        totalPauseMs: pauseStats.totalPauseMs,
        avgGapMs: pauseStats.avgGapMs,
        boundaryGaps: [...gaps],
        secondSamples,
        missedPairs: errorAnalysis.missedPairs,
        confusedKeys: errorAnalysis.confusedKeys,
      };

      onComplete(result);
    },
    [config, currentWordIndex, onComplete, settings]
  );

  // High-frequency timer loop while typing is running (drives timer, ghost caret, and timed completion)
  useEffect(() => {
    if (status !== 'running') return;

    const interval = window.setInterval(() => {
      if (startTimeRef.current === null || finishedRef.current) return;
      const now = performance.now();
      const elapsed = now - startTimeRef.current;
      setElapsedMs(elapsed);

      if (config.mode === 'timed' && elapsed >= config.timedDuration * 1000) {
        finalizeSession(words, config.timedDuration * 1000, peekCount);
      }
    }, 40);

    return () => window.clearInterval(interval);
  }, [status, config.mode, config.timedDuration, words, peekCount, finalizeSession]);

  // Append extra words automatically in timed mode when getting near the end
  useEffect(() => {
    if (config.mode === 'timed' && currentWordIndex > words.length - 35) {
      const more = generateStandardWords(50);
      setWords((prev) => [
        ...prev,
        ...more.map((w) => ({
          target: w,
          typed: '',
          completed: false,
          firstLetterTs: null,
          lastLetterTs: null,
        })),
      ]);
    }
  }, [config.mode, currentWordIndex, words.length]);

  // Global Shift peek listeners + Tab+Enter restart listener
  useEffect(() => {
    const handleWindowKeyDown = (e: KeyboardEvent) => {
      if (isModalOpen) return;

      if (e.key === 'Shift') {
        if (!e.repeat) {
          setIsPeeking(true);
          shiftUsedForCharRef.current = false;
        }
        return;
      }

      if (e.shiftKey && e.key.length === 1) {
        shiftUsedForCharRef.current = true;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        setTabArmed(true);
        if (tabTimerRef.current) window.clearTimeout(tabTimerRef.current);
        tabTimerRef.current = window.setTimeout(() => {
          setTabArmed(false);
        }, 2500);
        return;
      }

      if (e.key === 'Enter' && tabArmed) {
        e.preventDefault();
        setTabArmed(false);
        onRestart();
      }
    };

    const handleWindowKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        setIsPeeking(false);
        if (!shiftUsedForCharRef.current && status === 'running' && settings.readAheadEnabled) {
          setPeekCount((c) => c + 1);
        }
        shiftUsedForCharRef.current = false;
      }
    };

    window.addEventListener('keydown', handleWindowKeyDown);
    window.addEventListener('keyup', handleWindowKeyUp);
    return () => {
      window.removeEventListener('keydown', handleWindowKeyDown);
      window.removeEventListener('keyup', handleWindowKeyUp);
    };
  }, [isModalOpen, tabArmed, onRestart, status, settings.readAheadEnabled]);

  // Handle typing keystrokes inside the hidden input
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (isModalOpen || finishedRef.current) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    // Tab + Enter handled by window listener
    if (e.key === 'Tab') {
      e.preventDefault();
      return;
    }
    if (e.key === 'Enter') {
      if (tabArmed) {
        e.preventDefault();
        setTabArmed(false);
        onRestart();
      }
      return;
    }

    if (e.key !== 'Shift' && tabArmed) {
      setTabArmed(false);
    }

    // Backspace handling
    if (e.key === 'Backspace') {
      e.preventDefault();
      if (status !== 'running') return;

      setWords((prev) => {
        const next = [...prev];
        const cur = next[currentWordIndex];
        if (!cur) return prev;

        if (cur.typed.length > 0) {
          next[currentWordIndex] = {
            ...cur,
            typed: cur.typed.slice(0, -1),
          };
          return next;
        }

        // Move back to previous word if at char 0
        if (currentWordIndex > 0) {
          const prevIdx = currentWordIndex - 1;
          next[prevIdx] = {
            ...next[prevIdx],
            completed: false,
          };
          setCurrentWordIndex(prevIdx);
          return next;
        }

        return prev;
      });
      return;
    }

    // Spacebar advances to next word
    if (e.key === ' ') {
      e.preventDefault();
      if (status !== 'running') return;

      const curWord = words[currentWordIndex];
      if (!curWord || curWord.typed.length === 0) return;

      // In stop-on-error mode, require the current word to match before advancing
      if (settings.stopOnError && curWord.typed !== curWord.target) {
        setStopErrorFlash(true);
        window.setTimeout(() => setStopErrorFlash(false), 260);
        return;
      }

      const now = performance.now();
      const elapsed = startTimeRef.current ? now - startTimeRef.current : 0;

      keystrokesRef.current.push({
        elapsedMs: elapsed,
        timestampMs: now,
        wordIndex: currentWordIndex,
        charIndex: curWord.typed.length,
        expected: ' ',
        typed: ' ',
        isCorrect: curWord.typed === curWord.target,
        isExtra: false,
        isSpace: true,
      });

      const updatedWords = [...words];
      updatedWords[currentWordIndex] = {
        ...curWord,
        completed: true,
      };
      setWords(updatedWords);

      if (config.mode === 'words' && currentWordIndex >= words.length - 1) {
        finalizeSession(updatedWords, elapsed, peekCount);
        return;
      }

      setCurrentWordIndex((idx) => idx + 1);
      return;
    }

    // Printable single character
    if (e.key.length === 1) {
      e.preventDefault();
      const char = e.key;
      if (e.shiftKey) {
        shiftUsedForCharRef.current = true;
      }

      const now = performance.now();
      let startTs = startTimeRef.current;
      if (status === 'idle' || startTs === null) {
        startTs = now;
        startTimeRef.current = now;
        setStatus('running');
      }
      const elapsed = now - startTs;

      const curWord = words[currentWordIndex];
      if (!curWord) return;

      const pos = curWord.typed.length;
      const expected = pos < curWord.target.length ? curWord.target[pos] : '';
      const isExtra = pos >= curWord.target.length;
      const isCorrect = !isExtra && char === expected;

      keystrokesRef.current.push({
        elapsedMs: elapsed,
        timestampMs: now,
        wordIndex: currentWordIndex,
        charIndex: pos,
        expected,
        typed: char,
        isCorrect,
        isExtra,
        isSpace: false,
      });

      // Stop-on-error blocks advancing on wrong character
      if (settings.stopOnError && !isCorrect) {
        setStopErrorFlash(true);
        window.setTimeout(() => setStopErrorFlash(false), 240);
        return;
      }

      // Limit runaway extra characters to keep line geometry crisp
      if (curWord.typed.length >= curWord.target.length + 8) {
        return;
      }

      // Record word-boundary gap on the first letter of word > 0
      if (
        curWord.firstLetterTs === null &&
        currentWordIndex > 0 &&
        !recordedGapIndicesRef.current.has(currentWordIndex)
      ) {
        const prevWord = words[currentWordIndex - 1];
        if (prevWord && prevWord.lastLetterTs !== null) {
          const gapMs = Math.max(0, Math.round(now - prevWord.lastLetterTs));
          const isPause = gapMs > PAUSE_THRESHOLD_MS;
          boundaryGapsRef.current.push({
            fromWordIndex: currentWordIndex - 1,
            fromWord: prevWord.target,
            toWord: curWord.target,
            gapMs,
            isPause,
          });
          recordedGapIndicesRef.current.add(currentWordIndex);
          setLastGapMs(gapMs);
          if (isPause) {
            setPauseCount((p) => p + 1);
          }
        }
      }

      const newTyped = curWord.typed + char;
      const updatedWords = [...words];
      updatedWords[currentWordIndex] = {
        ...curWord,
        typed: newTyped,
        firstLetterTs: curWord.firstLetterTs ?? now,
        lastLetterTs: now,
      };
      setWords(updatedWords);

      // In word-count mode, finish immediately when the final letter of the last word is typed accurately
      if (
        config.mode === 'words' &&
        currentWordIndex === words.length - 1 &&
        newTyped === curWord.target
      ) {
        updatedWords[currentWordIndex] = {
          ...updatedWords[currentWordIndex],
          completed: true,
        };
        finalizeSession(updatedWords, elapsed, peekCount);
      }
    }
  };

  // Compute 3-line wrapping deterministically using measured char width
  const { lines, wordToLine, wordGlobalStarts } = useMemo(() => {
    const maxCharsPerLine = Math.max(16, Math.floor((containerWidth - 36) / Math.max(charWidth, 8)));
    const computedLines: number[][] = [];
    const wToL: number[] = new Array(words.length).fill(0);
    const globalStarts: number[] = new Array(words.length).fill(0);

    let line: number[] = [];
    let lineLen = 0;
    let runningGlobal = 0;

    words.forEach((w, idx) => {
      globalStarts[idx] = runningGlobal;
      const displayLen = Math.max(w.target.length, w.typed.length);
      runningGlobal += w.target.length + 1;

      const needed = line.length === 0 ? displayLen : displayLen + 1;
      if (line.length > 0 && lineLen + needed > maxCharsPerLine) {
        computedLines.push(line);
        line = [idx];
        lineLen = displayLen;
      } else {
        line.push(idx);
        lineLen += needed;
      }
      wToL[idx] = computedLines.length;
    });

    if (line.length > 0) {
      computedLines.push(line);
    }

    return { lines: computedLines, wordToLine: wToL, wordGlobalStarts: globalStarts };
  }, [words, containerWidth, charWidth]);

  const currentLineIndex = wordToLine[currentWordIndex] ?? 0;
  const visibleStartLine = currentLineIndex <= 1 ? 0 : currentLineIndex - 1;
  const visibleLines = lines.slice(visibleStartLine, visibleStartLine + 3);

  // Ghost caret position + Burst Limiter calculation
  const ghostCharIndex =
    status === 'running' ? getGhostCharOffset(elapsedMs, settings.targetPaceWpm) : 0;

  const currentWord = words[currentWordIndex];
  const userGlobalCharIndex =
    (wordGlobalStarts[currentWordIndex] ?? 0) +
    Math.min(currentWord?.typed.length ?? 0, currentWord?.target.length ?? 0);

  const burstExceeded =
    status === 'running' &&
    isBurstLimitExceeded(
      userGlobalCharIndex,
      ghostCharIndex,
      settings.burstLimiterChars,
      settings.burstLimiterEnabled
    );

  // Map ghostCharIndex to (wordIdx, charOffsetInWord)
  const ghostLocation = useMemo(() => {
    if (status !== 'running') return null;
    for (let i = 0; i < words.length; i++) {
      const start = wordGlobalStarts[i];
      const len = words[i].target.length;
      if (ghostCharIndex <= start + len) {
        return { wordIndex: i, charIndex: Math.max(0, ghostCharIndex - start) };
      }
    }
    return null;
  }, [status, words, wordGlobalStarts, ghostCharIndex]);

  // Live WPM calculation for HUD
  const liveStats = useMemo(() => {
    if (status === 'idle' || elapsedMs < 300) {
      return { wpm: 0 };
    }
    let correct = 0;
    words.forEach((w, idx) => {
      if (idx > currentWordIndex) return;
      for (let i = 0; i < w.typed.length && i < w.target.length; i++) {
        if (w.typed[i] === w.target[i]) correct += 1;
      }
      if (w.completed) correct += 1;
    });
    return { wpm: calculateWpm(correct, elapsedMs) };
  }, [words, currentWordIndex, status, elapsedMs]);

  const timeRemainingSec =
    config.mode === 'timed'
      ? Math.max(0, Math.ceil((config.timedDuration * 1000 - elapsedMs) / 1000))
      : null;

  const sizeStyles = FONT_SIZE_CLASSES[settings.fontSize];

  return (
    <main className="w-full max-w-[1040px] mx-auto px-6 pt-10 pb-12 flex flex-col justify-center min-h-[calc(100vh-150px)]">
      {/* Weak spots targeted pairs info line */}
      {config.drillSource === 'weakSpots' && targetedPairs.length > 0 && (
        <div className="mb-4 flex items-center gap-2 text-xs text-neutral-400">
          <span>Drilling weak pairs &amp; g/h words:</span>
          <span className="font-typing text-amber-300 tracking-wide">
            {targetedPairs.join(' · ')}
          </span>
        </div>
      )}

      {/* Minimal Live Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5 text-sm">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 tabular-nums">
          <div className="text-2xl font-semibold text-amber-400 font-typing whitespace-nowrap" data-testid="primary-counter">
            {config.mode === 'timed'
              ? `${timeRemainingSec}s`
              : `${Math.min(currentWordIndex, words.length)}/${words.length}`}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-400">
            <span className="whitespace-nowrap">
              Live <strong className="text-neutral-200 font-typing">{liveStats.wpm}</strong> wpm
            </span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">
              Target <strong className="text-neutral-300 font-typing">{settings.targetPaceWpm}</strong> wpm
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <PauseCircle className="w-3.5 h-3.5 text-neutral-500" aria-hidden="true" />
              Pauses{' '}
              <strong
                className={`font-typing ${pauseCount > 0 ? 'text-amber-300' : 'text-neutral-200'}`}
              >
                {pauseCount}
              </strong>
              {lastGapMs !== null && (
                <span className="text-neutral-500 ml-1">({lastGapMs}ms)</span>
              )}
            </span>
            {settings.readAheadEnabled && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <Eye className="w-3.5 h-3.5 text-neutral-500" aria-hidden="true" />
                  Peeks <strong className="text-neutral-200 font-typing">{peekCount}</strong>
                </span>
              </>
            )}
          </div>
        </div>

        {/* Live Pace / Peek / Restart State Indicator */}
        <div className="flex items-center gap-3 text-xs min-h-[24px]">
          {isPeeking && settings.readAheadEnabled && (
            <span className="text-amber-300 font-medium">Peeking (Shift held)</span>
          )}
          {burstExceeded && !isPeeking && (
            <span
              className="inline-flex items-center gap-1.5 text-amber-300 font-medium"
              role="status"
            >
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Slow down — eyes ahead (+{userGlobalCharIndex - ghostCharIndex} chars)</span>
            </span>
          )}
          {tabArmed && (
            <span className="text-amber-300 font-medium">
              Press Enter to restart
            </span>
          )}
        </div>
      </div>

      {/* Typing Stage Container */}
      <div
        ref={stageRef}
        onClick={() => inputRef.current?.focus()}
        data-testid="typing-stage"
        data-status={status}
        className={`relative w-full py-6 px-2 rounded-lg transition-opacity duration-300 cursor-text select-none ${
          burstExceeded ? 'burst-dimmed' : 'opacity-100'
        }`}
      >
        {/* Hidden input capturing keyboard typing cleanly */}
        <input
          ref={inputRef}
          type="text"
          value=""
          onChange={() => {}}
          onKeyDown={handleKeyDown}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          aria-label="Typing test input"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          className="sr-only"
        />

        {/* Hidden monospace character width probe */}
        <span
          ref={probeRef}
          aria-hidden="true"
          className={`font-typing ${sizeStyles.text} fixed -left-[9999px] top-0 whitespace-pre pointer-events-none`}
        >
          00000000000000000000
        </span>

        {/* Unfocused gentle overlay */}
        {!isFocused && !isModalOpen && status !== 'finished' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#111315]/75 backdrop-blur-[2px] rounded-lg">
            <button
              type="button"
              onClick={() => inputRef.current?.focus()}
              className="px-4 py-2 text-sm font-medium text-neutral-200 bg-[#1c2026] border border-white/10 rounded-md hover:border-amber-400/40 transition-colors cursor-pointer"
            >
              Click or press any key to focus typing area
            </button>
          </div>
        )}

        {/* 3-Line Monospace Word Stream */}
        <div
          className={`font-typing ${sizeStyles.text} flex flex-col gap-2 min-h-[120px] sm:min-h-[144px]`}
          aria-live="off"
        >
          {visibleLines.map((wordIndices, lineOffset) => (
            <div
              key={`${visibleStartLine + lineOffset}-${wordIndices[0]}`}
              className="flex flex-nowrap items-baseline whitespace-pre overflow-hidden"
            >
              {wordIndices.map((wIdx) => {
                const wordObj = words[wIdx];
                const isCurrentWord = wIdx === currentWordIndex;
                const isPastWord = wIdx < currentWordIndex;

                // Read-Ahead masking logic:
                // Once typing starts (status === 'running') and not peeking, hide current word + lookAheadDepth upcoming words
                const isMasked =
                  settings.readAheadEnabled &&
                  status === 'running' &&
                  !isPeeking &&
                  wIdx >= currentWordIndex &&
                  wIdx <= currentWordIndex + settings.lookAheadDepth;

                const targetChars = wordObj.target.split('');
                const extraChars =
                  wordObj.typed.length > wordObj.target.length
                    ? wordObj.typed.slice(wordObj.target.length).split('')
                    : [];

                const hasPastError =
                  isPastWord && wordObj.typed !== wordObj.target;

                const maskClass = isMasked
                  ? settings.maskStyle === 'blur'
                    ? 'blur-[7px] opacity-65'
                    : settings.maskStyle === 'block'
                    ? 'bg-[#252a33] text-transparent rounded-[3px]'
                    : 'opacity-0'
                  : '';

                return (
                  <span
                    key={wIdx}
                    data-word-index={wIdx}
                    data-masked={isMasked ? 'true' : 'false'}
                    className={`relative inline-flex items-baseline mr-[1ch] ${
                      hasPastError ? 'underline decoration-rose-500/70 decoration-2 underline-offset-4' : ''
                    }`}
                  >
                    {/* Word Characters (wrapped so caret can stay crisp above masked text) */}
                    <span className={`inline-flex items-baseline transition-[filter,opacity] duration-150 ${maskClass}`}>
                      {targetChars.map((ch, cIdx) => {
                        const typedChar = wordObj.typed[cIdx];
                        let colorClass = 'text-neutral-500';
                        if (isMasked && settings.maskStyle === 'block') {
                          colorClass = 'text-transparent';
                        } else if (typedChar !== undefined) {
                          colorClass =
                            typedChar === ch ? 'text-neutral-100' : 'text-rose-400';
                        } else if (isPastWord) {
                          colorClass = 'text-neutral-600';
                        }

                        return (
                          <span key={cIdx} className={`relative inline-block ${colorClass}`}>
                            {ch}
                          </span>
                        );
                      })}

                      {extraChars.map((ech, eIdx) => (
                        <span
                          key={`extra-${eIdx}`}
                          className={`relative inline-block ${
                            isMasked && settings.maskStyle === 'block'
                              ? 'text-transparent'
                              : 'text-rose-700'
                          }`}
                        >
                          {ech}
                        </span>
                      ))}
                    </span>

                    {/* Primary User Caret Overlay (always crisp & unblurred even when word is masked) */}
                    {isCurrentWord && (
                      <span
                        aria-hidden="true"
                        style={{
                          left: `${wordObj.typed.length}ch`,
                        }}
                        className={`pointer-events-none absolute top-[0.14em] z-10 w-[2.5px] ${sizeStyles.caretH} rounded-full transition-transform duration-75 ${
                          stopErrorFlash
                            ? 'bg-rose-500'
                            : 'bg-amber-400'
                        } ${status === 'idle' ? 'caret-idle' : ''}`}
                      />
                    )}

                    {/* Ghost Pace Caret Overlay */}
                    {ghostLocation && ghostLocation.wordIndex === wIdx && (
                      <span
                        aria-hidden="true"
                        style={{
                          left: `${ghostLocation.charIndex}ch`,
                        }}
                        className={`pointer-events-none absolute top-[0.14em] z-10 w-[2px] ${sizeStyles.caretH} bg-sky-400/60 rounded-full transition-[left] duration-75`}
                      />
                    )}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Uncluttered Keyboard Action & Shortcut Footer */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 text-xs text-neutral-500">
        <div className="flex flex-wrap items-center gap-5">
          <span>
            <kbd className="px-1.5 py-0.5 bg-[#1b1f24] border border-white/10 rounded text-neutral-300 font-typing">
              Tab
            </kbd>{' '}
            +{' '}
            <kbd className="px-1.5 py-0.5 bg-[#1b1f24] border border-white/10 rounded text-neutral-300 font-typing">
              Enter
            </kbd>{' '}
            restart
          </span>
          {settings.readAheadEnabled && (
            <span>
              Hold{' '}
              <kbd className="px-1.5 py-0.5 bg-[#1b1f24] border border-white/10 rounded text-neutral-300 font-typing">
                Shift
              </kbd>{' '}
              to peek
            </span>
          )}
          <span>
            <kbd className="px-1.5 py-0.5 bg-[#1b1f24] border border-white/10 rounded text-neutral-300 font-typing">
              Esc
            </kbd>{' '}
            settings
          </span>
        </div>

        <button
          type="button"
          onClick={onRestart}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.04] rounded transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Restart Test</span>
        </button>
      </div>
    </main>
  );
};
