import React, { useState, useEffect, useRef } from 'react';
import { Eye, Mic, Activity, Loader2 } from 'lucide-react';
import { GoogleGenAI } from '@google/genai';
import { AppMode, Language, LiveModeVariant } from '../types';
import { blobToBase64 } from '../utils/audioUtils';
import { strings } from '../utils/localization';
import { createSonarLoop } from '../utils/soundEffects';

interface VoiceMenuProps {
  onSelect: (mode: AppMode, variant?: LiveModeVariant) => void;
  apiKey: string;
  speak: (text: string) => void;
  language: Language;
}

const VoiceMenu: React.FC<VoiceMenuProps> = ({ onSelect, apiKey, speak, language }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isBooting, setIsBooting] = useState(true);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const hasSpokenIntro = useRef(false);

  const playBeep = (type: 'start' | 'end') => {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.frequency.value = type === 'start' ? 880 : 440;
    osc.type = 'sine';
    
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
    
    osc.start(now);
    osc.stop(now + 0.2);
  };

  useEffect(() => {
    if (!hasSpokenIntro.current) {
      hasSpokenIntro.current = true;
      
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const stopSonar = createSonarLoop(ctx);

      speak(strings[language].homeIntro).then(() => {
          stopSonar();
          setIsBooting(false);
      });
    } else {
        setIsBooting(false);
    }
    
    const handleContext = (e: Event) => e.preventDefault();
    document.addEventListener('contextmenu', handleContext);
    return () => document.removeEventListener('contextmenu', handleContext);
  }, [speak, language]);

  const startRecording = async () => {
    try {
      playBeep('start');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (e) {
      console.error("Mic access failed", e);
      speak(strings[language].errorMic);
    }
  };

  const stopRecordingAndAnalyze = async () => {
    if (!mediaRecorderRef.current || !isRecording) return;
    
    playBeep('end');
    
    return new Promise<void>((resolve) => {
        mediaRecorderRef.current!.onstop = async () => {
            const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
            mediaRecorderRef.current?.stream.getTracks().forEach(t => t.stop());
            await analyzeIntent(blob);
            resolve();
        };
        mediaRecorderRef.current!.stop();
        setIsRecording(false);
    });
  };

  const analyzeIntent = async (audioBlob: Blob) => {
    setIsProcessing(true);
    try {
        const base64Audio = await blobToBase64(audioBlob);
        const ai = new GoogleGenAI({ apiKey });
        
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: {
                parts: [
                    { inlineData: { mimeType: 'audio/webm', data: base64Audio } },
                    { text: `
                    Analyze user's voice command (Language: ${language}). Return JSON object with 'mode' and 'variant'.
                    
                    Modes:
                    1. LIVE_ASSIST
                       - variant: 'street' (Keywords: Walk, Traffic, Outside, Signal, Light, Station)
                       - variant: 'cooking' (Keywords: Cook, Kitchen, Recipe, Boil, Fire)
                       - variant: 'general' (Keywords: See, Look, Eye, Start, Surroundings)
                    2. SNAPSHOT_READ (Keywords: Read, Expiration, Date, Price, Shop, Text, Document)
                    3. FUTURE_PREP (Keywords: Plan, Anxiety, Talk, Future, Fear, Counsel)
                    4. GLAUCOMA_SIM (Keywords: Simulation, Vision loss, Glaucoma, Experience, See future, Blindness test)
                    5. AUDIO_PLAYER (Keywords: News, Radio, Music, Relax, Sleep, Audio)

                    Return ONLY JSON: { "mode": "ENUM_VALUE", "variant": "variant_value" }
                    ` }
                ]
            }
        });

        const text = response.text?.replace(/```json/g, '').replace(/```/g, '').trim();
        const result = JSON.parse(text || '{}');
        const mode = result.mode as AppMode || AppMode.LIVE_ASSIST;
        const variant = result.variant as LiveModeVariant || 'general';

        console.log("Detected:", mode, variant);
        onSelect(mode, variant);

    } catch (e) {
        console.error(e);
        speak("Sorry, please try again.");
    } finally {
        setIsProcessing(false);
    }
  };

  const lastTapRef = useRef<number>(0);
  const handleTouchStart = (e: React.TouchEvent | React.MouseEvent) => {
      const now = Date.now();
      if (now - lastTapRef.current < 300) {
          playBeep('start');
          onSelect(AppMode.LIVE_ASSIST, 'general');
          return;
      }
      lastTapRef.current = now;
      
      if (!isBooting) startRecording();
  };

  const handleTouchEnd = (e: React.TouchEvent | React.MouseEvent) => {
      if (isRecording) {
        stopRecordingAndAnalyze();
      }
  };

  return (
    <div 
        className="h-full w-full flex flex-col items-center justify-center bg-eye-black select-none touch-none"
        onPointerDown={handleTouchStart}
        onPointerUp={handleTouchEnd}
        onPointerLeave={() => isRecording && stopRecordingAndAnalyze()}
    >
        <div className={`transition-all duration-200 ${isRecording ? 'scale-110' : 'scale-100'}`}>
            {isBooting ? (
                <div className="flex flex-col items-center gap-8">
                     <div className="relative">
                        <div className="absolute inset-0 bg-eye-yellow rounded-full animate-ping opacity-30"></div>
                        <Loader2 size={120} className="text-eye-yellow animate-spin relative z-10" />
                     </div>
                     <p className="text-eye-yellow animate-pulse font-bold">{strings[language].splashLoading}</p>
                </div>
            ) : isProcessing ? (
                <Activity size={120} className="text-eye-yellow animate-spin" />
            ) : isRecording ? (
                <div className="relative">
                    <div className="absolute inset-0 bg-red-600 rounded-full animate-ping opacity-50"></div>
                    <Mic size={120} className="text-red-500 relative z-10" />
                </div>
            ) : (
                <div className="flex flex-col items-center gap-8 opacity-80">
                     <Eye size={120} className="text-eye-yellow" />
                     <div className="flex flex-col items-center space-y-2 text-center p-4">
                        <p className="text-white text-2xl font-bold whitespace-pre-wrap">{strings[language].homePrompt}</p>
                     </div>
                </div>
            )}
        </div>

        <div className="absolute bottom-10 px-8 text-center pointer-events-none w-full">
            <p className={`text-3xl font-bold transition-colors duration-200 ${isRecording ? 'text-red-500' : 'text-eye-blue'}`}>
                {isProcessing ? strings[language].processing : isRecording ? strings[language].listening : ""}
            </p>
        </div>
    </div>
  );
};

export default VoiceMenu;