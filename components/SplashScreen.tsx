import React from 'react';
import { Power, Eye } from 'lucide-react';
import { playBootSound } from '../utils/soundEffects';
import { strings } from '../utils/localization';
import { Language } from '../types';

interface SplashScreenProps {
  onStart: () => void;
  language?: Language; // Optional, might not be known yet
}

const SplashScreen: React.FC<SplashScreenProps> = ({ onStart, language = 'en' }) => {
  const handleStart = () => {
    // Unlock AudioContext by playing a sound on interaction
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    playBootSound(ctx);
    
    // Slight delay to let sound start before transitioning
    setTimeout(() => {
        onStart();
    }, 100);
  };

  return (
    <div 
        onClick={handleStart}
        className="h-screen w-screen bg-eye-black flex flex-col items-center justify-center p-8 cursor-pointer active:bg-gray-900 transition-colors"
    >
      <div className="animate-pulse mb-8">
        <Eye size={120} className="text-eye-yellow" />
      </div>
      
      <div className="bg-eye-yellow text-black rounded-full p-8 border-4 border-white shadow-[0_0_30px_rgba(250,255,0,0.5)]">
        <Power size={64} />
      </div>

      <h1 className="text-4xl font-bold text-white mt-8 text-center animate-bounce">
        {strings[language].splashTap}
      </h1>
      
      <p className="text-gray-400 mt-4 text-center">
        【目】Eye - AI Visual Assistant
      </p>
    </div>
  );
};

export default SplashScreen;