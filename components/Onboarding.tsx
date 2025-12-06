import React, { useState, useEffect, useRef } from 'react';
import { Mic, CheckCircle, Loader2 } from 'lucide-react';
import { GoogleGenAI, Type } from '@google/genai';
import { blobToBase64 } from '../utils/audioUtils';
import { createSonarLoop } from '../utils/soundEffects';
import { Language, UserSettings } from '../types';
import { strings } from '../utils/localization';

interface OnboardingProps {
  apiKey: string;
  speak: (text: string) => void;
  onComplete: (settings: UserSettings) => void;
}

const Onboarding: React.FC<OnboardingProps> = ({ apiKey, speak, onComplete }) => {
  const [step, setStep] = useState<'booting' | 'intro' | 'listening' | 'processing' | 'confirmed'>('booting');
  const [detectedLang, setDetectedLang] = useState<Language>('en');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const hasStarted = useRef(false);

  // Initial greeting sequence
  useEffect(() => {
    if (!hasStarted.current) {
      hasStarted.current = true;
      
      // Start waiting sound
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const stopSonar = createSonarLoop(ctx);

      const introText = "Welcome to Eye. I will help you see. First, please tell me, what language do you speak?";
      
      // Fetch TTS
      speak(introText).then(() => {
         // This promise resolves when generation is done and audio STARTS playing
         stopSonar();
         setStep('intro');
         
         // Start listening after intro speech roughly ends
         setTimeout(() => {
             if (step !== 'confirmed') startListening();
         }, 5000);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startListening = async () => {
    try {
      setStep('listening');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorder.start();
      
      // Listen for 4 seconds
      setTimeout(() => {
        if (mediaRecorder.state === 'recording') {
            mediaRecorder.stop();
        }
      }, 4000);

      mediaRecorder.onstop = async () => {
        setStep('processing');
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        mediaRecorder.stream.getTracks().forEach(t => t.stop());
        await analyzeLanguage(blob);
      };

    } catch (e) {
      console.error(e);
      speak("I could not hear you. Please tap the screen to try again.");
      setStep('intro');
    }
  };

  const analyzeLanguage = async (audioBlob: Blob) => {
    try {
        const base64Audio = await blobToBase64(audioBlob);
        const ai = new GoogleGenAI({ apiKey });
        
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: {
                parts: [
                    { inlineData: { mimeType: 'audio/webm', data: base64Audio } },
                    { text: `
                    Listen to the user. Identify the language they are speaking.
                    Return a JSON object with:
                    - "language": one of "en", "ja", "es", "zh", "fr" (default "en" if unclear)
                    - "confirmation_message": A short, natural sentence in that language confirming the setup is done. E.g., "Japanese, understood. Setup complete."
                    ` }
                ]
            },
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        language: { type: Type.STRING, enum: ["en", "ja", "es", "zh", "fr"] },
                        confirmation_message: { type: Type.STRING }
                    }
                }
            }
        });

        const result = JSON.parse(response.text || '{}');
        const lang: Language = result.language || 'en';
        const message = result.confirmation_message || "English selected. Setup complete.";

        setDetectedLang(lang);
        setStep('confirmed');
        
        speak(message);

        // Wait for speech to finish then save
        setTimeout(() => {
            onComplete({
                language: lang,
                isOnboarded: true,
                preferences: 'standard'
            });
        }, 3000);

    } catch (e) {
        console.error(e);
        speak("Sorry, I didn't catch that. Let's try English.");
        onComplete({ language: 'en', isOnboarded: true });
    }
  };

  return (
    <div 
        onClick={() => (step === 'intro' || step === 'booting') && startListening()}
        className="h-full w-full flex flex-col items-center justify-center bg-eye-black text-white p-8 text-center"
    >
        {step === 'booting' ? (
            <div className="flex flex-col items-center">
                <div className="relative">
                    <div className="absolute inset-0 bg-eye-blue rounded-full animate-ping opacity-50"></div>
                    <div className="bg-black border-4 border-eye-blue rounded-full p-8 relative z-10">
                        <Loader2 size={80} className="text-eye-blue animate-spin" />
                    </div>
                </div>
                <h2 className="text-2xl font-bold mt-8 text-eye-blue animate-pulse">Initializing Voice...</h2>
            </div>
        ) : step === 'listening' ? (
            <div className="animate-pulse">
                <Mic size={80} className="text-red-500 mb-4 mx-auto" />
                <h2 className="text-2xl font-bold">Listening...</h2>
            </div>
        ) : step === 'processing' ? (
            <div className="animate-bounce">
                <div className="h-4 w-4 bg-eye-yellow rounded-full mx-auto mb-4"></div>
                <h2 className="text-2xl font-bold">Setting up...</h2>
            </div>
        ) : step === 'confirmed' ? (
            <div>
                <CheckCircle size={80} className="text-green-500 mb-4 mx-auto" />
                <h2 className="text-2xl font-bold">OK! ({detectedLang})</h2>
            </div>
        ) : (
            <div>
                <h1 className="text-3xl font-bold mb-8 text-eye-yellow">Welcome to Eye</h1>
                <p className="text-xl mb-8">What language do you speak?</p>
                <div className="p-8 border-2 border-white rounded-full inline-block">
                    <Mic size={48} />
                </div>
                <p className="mt-4 text-sm text-gray-400">Tap to speak</p>
            </div>
        )}
    </div>
  );
};

export default Onboarding;