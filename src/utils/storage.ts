import {
  AppSettings,
  CumulativeErrorProfile,
  SessionResult,
  TestConfig,
} from '../types/typing';

const SETTINGS_KEY = 'aheadtype_settings_v1';
const CONFIG_KEY = 'aheadtype_config_v1';
const HISTORY_KEY = 'aheadtype_history_v1';
const ERROR_PROFILE_KEY = 'aheadtype_error_profile_v1';

export const MAX_HISTORY_SESSIONS = 30;

export const DEFAULT_SETTINGS: AppSettings = {
  readAheadEnabled: true,
  maskStyle: 'blur',
  lookAheadDepth: 1,
  targetPaceWpm: 65,
  burstLimiterEnabled: true,
  burstLimiterChars: 10,
  stopOnError: false,
  fontSize: 'md',
};

export const DEFAULT_CONFIG: TestConfig = {
  mode: 'words',
  timedDuration: 30,
  wordCount: 25,
  drillSource: 'english',
  customDrillInput: 'through thought light night laugh eight together high hang gush',
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadConfig(): TestConfig {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return DEFAULT_CONFIG;
    return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function saveConfig(config: TestConfig): void {
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadHistory(): SessionResult[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-MAX_HISTORY_SESSIONS) : [];
  } catch {
    return [];
  }
}

export function appendSessionToHistory(session: SessionResult): SessionResult[] {
  const existing = loadHistory();
  const updated = [...existing, session].slice(-MAX_HISTORY_SESSIONS);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  return updated;
}

export function clearHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // Ignore
  }
}

export function loadErrorProfile(): CumulativeErrorProfile {
  try {
    const raw = localStorage.getItem(ERROR_PROFILE_KEY);
    if (!raw) return { missedPairs: {}, confusedKeys: {} };
    const parsed = JSON.parse(raw);
    return {
      missedPairs: parsed.missedPairs ?? {},
      confusedKeys: parsed.confusedKeys ?? {},
    };
  } catch {
    return { missedPairs: {}, confusedKeys: {} };
  }
}

export function updateErrorProfile(session: SessionResult): CumulativeErrorProfile {
  const profile = loadErrorProfile();

  for (const item of session.missedPairs) {
    profile.missedPairs[item.pair] = (profile.missedPairs[item.pair] ?? 0) + item.count;
  }

  for (const conf of session.confusedKeys) {
    const key = `${conf.expected}\u2192${conf.typed}`;
    profile.confusedKeys[key] = (profile.confusedKeys[key] ?? 0) + conf.count;
  }

  try {
    localStorage.setItem(ERROR_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore
  }
  return profile;
}
