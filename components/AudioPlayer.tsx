import React, { useState } from 'react';
import { Play, Pause, Radio, BookOpen, Newspaper } from 'lucide-react';
import { Language } from '../types';
import { strings } from '../utils/localization';

interface AudioPlayerProps {
  language: Language;
  speak: (text: string) => void;
}

const AudioPlayer: React.FC<AudioPlayerProps> = ({ language, speak }) => {
  const [isPlaying, setIsPlaying] = useState<string | null>(null);

  const tracks = [
    { id: 'news', icon: <Newspaper size={48} />, label: strings[language].audioNews },
    { id: 'book', icon: <BookOpen size={48} />, label: strings[language].audioBook },
    { id: 'radio', icon: <Radio size={48} />, label: strings[language].audioRadio },
  ];

  const handlePlay = (id: string, label: string) => {
    if (isPlaying === id) {
      setIsPlaying(null);
      speak(`${strings[language].paused}`);
    } else {
      setIsPlaying(id);
      // Mock playback using TTS for now, or imagine a real stream
      speak(`${strings[language].playing} ${label}.`);
    }
  };

  return (
    <div className="h-full flex flex-col bg-eye-black text-white">
      <div className="p-6 border-b border-eye-gray bg-eye-gray/30">
        <h2 className="text-3xl font-bold text-eye-yellow">{strings[language].audioTitle}</h2>
      </div>

      <div className="flex-grow flex flex-col items-center justify-center gap-6 p-6">
        {tracks.map((track) => (
          <button
            key={track.id}
            onClick={() => handlePlay(track.id, track.label)}
            className={`w-full max-w-md p-8 rounded-3xl border-4 flex items-center justify-between transition-all active:scale-95 ${
              isPlaying === track.id
                ? 'bg-eye-yellow text-black border-white'
                : 'bg-eye-gray text-white border-eye-gray hover:border-eye-yellow'
            }`}
          >
            <div className="flex items-center gap-6">
              {track.icon}
              <span className="text-2xl font-bold">{track.label}</span>
            </div>
            {isPlaying === track.id ? <Pause size={48} /> : <Play size={48} />}
          </button>
        ))}
      </div>
      
      {/* Visualizer Mock */}
      {isPlaying && (
        <div className="h-24 bg-black flex items-center justify-center gap-2">
            {[...Array(10)].map((_, i) => (
                <div key={i} className="w-4 bg-eye-blue animate-pulse" style={{ height: `${Math.random() * 100}%`, animationDuration: `${0.5 + Math.random()}s` }}></div>
            ))}
        </div>
      )}
    </div>
  );
};

export default AudioPlayer;