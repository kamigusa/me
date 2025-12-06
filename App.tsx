import React, { useState, useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import LiveVisualAssistant from './components/LiveVisualAssistant';
import SnapshotReader from './components/SnapshotReader';
import FuturePrepGuide from './components/FuturePrepGuide';
import AudioPlayer from './components/AudioPlayer';
import GlaucomaSimulator from './components/GlaucomaSimulator';
import VoiceMenu from './components/VoiceMenu';
import Onboarding from './components/Onboarding';
import SplashScreen from './components/SplashScreen';
import { AppMode, UserSettings, LiveModeVariant } from './types';
import { useGeminiTTS } from './hooks/useGeminiTTS';
import { strings } from './utils/localization';

const API_KEY = process.env.API_KEY || '';
const SETTINGS_KEY = 'eye_app_settings';

const App: React.FC = () => {
  const [currentMode, setCurrentMode] = useState<AppMode | null>(null);
  const [liveVariant, setLiveVariant] = useState<LiveModeVariant>('general');
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [hasInteracted, setHasInteracted] = useState(false);
  const { speak, stop } = useGeminiTTS(API_KEY);

  useEffect(() => {
    const saved = localStorage.getItem(SETTINGS_KEY);
    if (saved) {
      setSettings(JSON.parse(saved));
      setCurrentMode(AppMode.HOME);
    } else {
      setCurrentMode(AppMode.ONBOARDING);
    }
  }, []);

  const handleOnboardingComplete = (newSettings: UserSettings) => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(newSettings));
    setSettings(newSettings);
    setCurrentMode(AppMode.HOME);
  };

  const handleModeSelect = (mode: AppMode, variant: LiveModeVariant = 'general') => {
      setLiveVariant(variant);
      setCurrentMode(mode);
  };

  const handleBack = () => {
    stop();
    setCurrentMode(AppMode.HOME);
  };

  const handleSplashStart = () => {
      setHasInteracted(true);
  };

  useEffect(() => {
    if (!settings || !currentMode) return;
    const lang = settings.language;

    if (currentMode === AppMode.HOME) {
      // Menu handles itself
    } else if (currentMode === AppMode.LIVE_ASSIST) {
       // Live handles itself
    } else if (currentMode === AppMode.SNAPSHOT_READ) {
      speak(strings[lang].snapshotReadStart);
    } else if (currentMode === AppMode.FUTURE_PREP) {
      speak(strings[lang].futurePrepStart);
    } else if (currentMode === AppMode.AUDIO_PLAYER) {
      speak(strings[lang].audioPlayerStart);
    } else if (currentMode === AppMode.GLAUCOMA_SIM) {
      // Simulator handles itself to speak intro
    }
  }, [currentMode, settings, speak, liveVariant]);
  
  if (!API_KEY) {
    return (
      <div className="h-screen w-screen bg-eye-black text-eye-yellow flex items-center justify-center p-8 text-center">
        <div>
          <AlertTriangle size={64} className="mx-auto mb-4" />
          <h1 className="text-3xl font-bold mb-4">API Key Missing</h1>
          <p>Please provide a valid Gemini API Key in the environment.</p>
        </div>
      </div>
    );
  }

  // Show Splash Screen first to unlock audio context
  if (!hasInteracted) {
      return <SplashScreen onStart={handleSplashStart} language={settings?.language || 'en'} />;
  }

  if (currentMode === null) return null;

  const renderContent = () => {
    if (currentMode === AppMode.ONBOARDING) {
        return <Onboarding apiKey={API_KEY} speak={speak} onComplete={handleOnboardingComplete} />;
    }

    const lang = settings?.language || 'en';

    switch (currentMode) {
      case AppMode.LIVE_ASSIST:
        return <LiveVisualAssistant apiKey={API_KEY} speak={speak} stopTTS={stop} language={lang} modeVariant={liveVariant} onBack={handleBack} />;
      case AppMode.SNAPSHOT_READ:
        return <SnapshotReader apiKey={API_KEY} speak={speak} stopSpeak={stop} language={lang} />;
      case AppMode.FUTURE_PREP:
        return <FuturePrepGuide apiKey={API_KEY} language={lang} />;
      case AppMode.AUDIO_PLAYER:
        return <AudioPlayer language={lang} speak={speak} />;
      case AppMode.GLAUCOMA_SIM:
        return <GlaucomaSimulator apiKey={API_KEY} language={lang} speak={speak} stopTTS={stop} />;
      default:
        return <VoiceMenu onSelect={handleModeSelect} apiKey={API_KEY} speak={speak} language={lang} />;
    }
  };

  return (
    <div className="h-[100dvh] w-screen flex flex-col bg-eye-black text-white font-sans overflow-hidden">
      {currentMode !== AppMode.HOME && currentMode !== AppMode.ONBOARDING && (
        <header className="h-16 bg-eye-black border-b border-eye-gray flex items-center justify-between px-4 shrink-0 z-50">
          <button
            onClick={handleBack}
            className="text-eye-yellow font-bold text-lg border-2 border-eye-yellow rounded-lg px-6 py-2 active:bg-eye-yellow active:text-black transition-colors"
          >
            ← {settings ? strings[settings.language].back : 'Back'}
          </button>
          <h1 className="text-xl font-bold text-white">【目】Eye</h1>
        </header>
      )}

      <main className="flex-grow overflow-hidden relative">
        {renderContent()}
      </main>
    </div>
  );
};

export default App;