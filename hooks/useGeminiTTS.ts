import { useRef, useCallback, useEffect } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import { base64ToUint8Array, decodeAudioData } from '../utils/audioUtils';

export const useGeminiTTS = (apiKey: string) => {
  const audioContextRef = useRef<AudioContext | null>(null);
  const currentSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const isSpeakingRef = useRef(false);

  useEffect(() => {
    // Initialize AudioContext
    audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    return () => {
      audioContextRef.current?.close();
    };
  }, []);

  const stop = useCallback(() => {
    if (currentSourceRef.current) {
      try {
        currentSourceRef.current.stop();
      } catch (e) {
        // Ignore errors if already stopped
      }
      currentSourceRef.current = null;
    }
    isSpeakingRef.current = false;
  }, []);

  const speak = useCallback(async (text: string) => {
    if (!apiKey || !text) return;
    
    // Stop previous speech
    stop();
    isSpeakingRef.current = true;

    try {
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-preview-tts',
        contents: [{ parts: [{ text }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' }, // 'Kore' is a warm, natural voice
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio || !isSpeakingRef.current) return;

      if (audioContextRef.current?.state === 'suspended') {
        await audioContextRef.current.resume();
      }

      if (!audioContextRef.current) return;

      const audioBuffer = await decodeAudioData(
        base64ToUint8Array(base64Audio),
        audioContextRef.current,
        24000
      );

      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContextRef.current.destination);
      
      source.onended = () => {
        if (currentSourceRef.current === source) {
            currentSourceRef.current = null;
            isSpeakingRef.current = false;
        }
      };

      currentSourceRef.current = source;
      source.start();

    } catch (error) {
      console.error("Gemini TTS Error:", error);
      isSpeakingRef.current = false;
      // Fallback to browser TTS in worst case, or simple error tone
    }
  }, [apiKey, stop]);

  return { speak, stop };
};