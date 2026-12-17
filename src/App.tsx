import { useCallback, useEffect, useState } from 'react';
import { ActiveView, TopBar } from './components/TopBar';
import { ConfigRibbon } from './components/ConfigRibbon';
import { TypingArena } from './components/TypingArena';
import { ResultsScreen } from './components/ResultsScreen';
import { SettingsModal } from './components/SettingsModal';
import { CustomDrillModal } from './components/CustomDrillModal';
import { HistoryView } from './components/HistoryView';
import {
  AppSettings,
  CumulativeErrorProfile,
  SessionResult,
  TestConfig,
} from './types/typing';
import { generateDrillWords } from './utils/drillGenerator';
import {
  appendSessionToHistory,
  clearHistory,
  loadConfig,
  loadErrorProfile,
  loadHistory,
  loadSettings,
  saveConfig,
  saveSettings,
  updateErrorProfile,
} from './utils/storage';

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [config, setConfig] = useState<TestConfig>(() => loadConfig());
  const [history, setHistory] = useState<SessionResult[]>(() => loadHistory());
  const [errorProfile, setErrorProfile] = useState<CumulativeErrorProfile>(() =>
    loadErrorProfile()
  );

  const [activeView, setActiveView] = useState<ActiveView>('train');
  const [lastResult, setLastResult] = useState<SessionResult | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);

  const buildWordBatch = useCallback(
    (cfg: TestConfig, profile: CumulativeErrorProfile) => {
      const count = cfg.mode === 'words' ? cfg.wordCount : 120;
      return generateDrillWords({
        source: cfg.drillSource,
        count,
        profile,
        customInput: cfg.customDrillInput,
      });
    },
    []
  );

  const [generated, setGenerated] = useState<{
    words: string[];
    targetedPairs: string[];
  }>(() => buildWordBatch(loadConfig(), loadErrorProfile()));

  const restartTest = useCallback(
    (overrideConfig?: TestConfig, overrideProfile?: CumulativeErrorProfile) => {
      const cfg = overrideConfig ?? config;
      const prof = overrideProfile ?? errorProfile;
      setGenerated(buildWordBatch(cfg, prof));
      setSessionKey((k) => k + 1);
      setActiveView('train');
    },
    [buildWordBatch, config, errorProfile]
  );

  const handleUpdateSettings = useCallback((partial: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      saveSettings(next);
      return next;
    });
  }, []);

  const handleUpdateConfig = useCallback(
    (partial: Partial<TestConfig>) => {
      const next = { ...config, ...partial };
      setConfig(next);
      saveConfig(next);
      restartTest(next);
    },
    [config, restartTest]
  );

  const handleSessionComplete = useCallback((result: SessionResult) => {
    setLastResult(result);
    const updatedHistory = appendSessionToHistory(result);
    const updatedProfile = updateErrorProfile(result);
    setHistory(updatedHistory);
    setErrorProfile(updatedProfile);
    setActiveView('results');
  }, []);

  const handlePracticeWeakSpots = useCallback(() => {
    const next: TestConfig = { ...config, drillSource: 'weakSpots' };
    setConfig(next);
    saveConfig(next);
    restartTest(next, errorProfile);
  }, [config, errorProfile, restartTest]);

  const handleClearHistory = useCallback(() => {
    clearHistory();
    setHistory([]);
  }, []);

  // Global keyboard shortcuts for Escape (open settings / return to train) and Tab+Enter on Results/History
  useEffect(() => {
    let tabPressed = false;
    let tabTimer: number | null = null;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isSettingsOpen || isCustomModalOpen) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        if (activeView === 'train') {
          setIsSettingsOpen(true);
        } else {
          setActiveView('train');
        }
        return;
      }

      if (activeView !== 'train') {
        if (e.key === 'Tab') {
          e.preventDefault();
          tabPressed = true;
          if (tabTimer) window.clearTimeout(tabTimer);
          tabTimer = window.setTimeout(() => {
            tabPressed = false;
          }, 2500);
        } else if (e.key === 'Enter' && tabPressed) {
          e.preventDefault();
          tabPressed = false;
          restartTest();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (tabTimer) window.clearTimeout(tabTimer);
    };
  }, [activeView, isSettingsOpen, isCustomModalOpen, restartTest]);

  return (
    <div className="min-h-screen bg-[#111315] text-neutral-100 flex flex-col">
      <TopBar
        activeView={activeView}
        onNavigate={(view) => {
          if (view === 'train' && activeView !== 'train') {
            setActiveView('train');
          } else {
            setActiveView(view);
          }
        }}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onRestart={() => restartTest()}
        historyCount={history.length}
      />

      {activeView === 'train' && (
        <>
          <ConfigRibbon
            config={config}
            settings={settings}
            onUpdateConfig={handleUpdateConfig}
            onUpdateSettings={handleUpdateSettings}
            onOpenCustomModal={() => setIsCustomModalOpen(true)}
          />
          <TypingArena
            initialWords={generated.words}
            targetedPairs={generated.targetedPairs}
            config={config}
            settings={settings}
            onComplete={handleSessionComplete}
            onRestart={() => restartTest()}
            isModalOpen={isSettingsOpen || isCustomModalOpen}
            sessionKey={sessionKey}
          />
        </>
      )}

      {activeView === 'results' && lastResult && (
        <ResultsScreen
          result={lastResult}
          history={history}
          settings={settings}
          onRestart={() => restartTest()}
          onPracticeWeakSpots={handlePracticeWeakSpots}
        />
      )}

      {activeView === 'history' && (
        <HistoryView
          history={history}
          errorProfile={errorProfile}
          onClearHistory={handleClearHistory}
          onBackToTrain={() => setActiveView('train')}
        />
      )}

      <SettingsModal
        isOpen={isSettingsOpen}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onClose={() => setIsSettingsOpen(false)}
      />

      <CustomDrillModal
        isOpen={isCustomModalOpen}
        initialText={config.customDrillInput}
        onApply={(customDrillInput) => {
          handleUpdateConfig({ drillSource: 'custom', customDrillInput });
        }}
        onClose={() => setIsCustomModalOpen(false)}
      />
    </div>
  );
}
