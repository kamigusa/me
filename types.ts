export enum AppMode {
  HOME = 'HOME',
  LIVE_ASSIST = 'LIVE_ASSIST',
  SNAPSHOT_READ = 'SNAPSHOT_READ',
  FUTURE_PREP = 'FUTURE_PREP',
  GLAUCOMA_SIM = 'GLAUCOMA_SIM', // New: Simulation mode
  AUDIO_PLAYER = 'AUDIO_PLAYER',
  ONBOARDING = 'ONBOARDING',
}

export type LiveModeVariant = 'general' | 'street' | 'cooking';

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}

export type ProcessingStatus = 'idle' | 'recording' | 'processing' | 'playing';

export type Language = 'en' | 'ja' | 'es' | 'zh' | 'fr';

export interface UserSettings {
  language: Language;
  isOnboarded: boolean;
  preferences?: string;
}