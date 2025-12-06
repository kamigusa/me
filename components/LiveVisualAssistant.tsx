import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { createPcmBlob, base64ToUint8Array, decodeAudioData, blobToBase64 } from '../utils/audioUtils';
import { Mic, MicOff } from 'lucide-react';
import { Language } from '../types';
import { getSystemPrompt } from '../utils/localization';

interface LiveVisualAssistantProps {
  apiKey: string;
  speak: (text: string) => void;
  stopTTS: () => void;
  language: Language;
}

const LiveVisualAssistant: React.FC<LiveVisualAssistantProps> = ({ apiKey, speak, stopTTS, language }) => {
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Audio Contexts
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  // Session Management
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const frameIntervalRef = useRef<number | null>(null);
  const activeRef = useRef(false); // To track component mount state

  const stopAudio = useCallback(() => {
    if (outputAudioContextRef.current) {
        outputAudioContextRef.current.suspend();
    }
    sourcesRef.current.forEach(source => {
        try { source.stop(); } catch(e) {}
    });
    sourcesRef.current.clear();
    nextStartTimeRef.current = 0;
  }, []);

  const initializeSession = async () => {
    setError(null);
    try {
      // IMMEDIATELY stop any previous TTS from the menu to avoid overlap
      stopTTS();

      const ai = new GoogleGenAI({ apiKey });
      
      // Setup Audio Contexts
      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      const inputCtx = inputAudioContextRef.current;
      const outputCtx = outputAudioContextRef.current;
      const outputNode = outputCtx.createGain();
      outputNode.connect(outputCtx.destination);

      // Get Media Stream (Video + Audio)
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }, 
        video: { 
          facingMode: { ideal: 'environment' },
          width: { ideal: 640 },
          height: { ideal: 480 }
        } 
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const systemInstruction = getSystemPrompt(language, 'LIVE');

      // Connect to Gemini Live
      sessionPromiseRef.current = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        callbacks: {
          onopen: () => {
            console.log('Gemini Live Connected');
            setIsConnected(true);
            activeRef.current = true;
            
            // DO NOT use `speak()` here. 
            // The Live model itself will say hello if prompted or just start listening.
            // If we want a beep, we can do a local beep, but let's keep it clean.

            // Start Audio Stream Processing
            const source = inputCtx.createMediaStreamSource(stream);
            const scriptProcessor = inputCtx.createScriptProcessor(4096, 1, 1);
            
            scriptProcessor.onaudioprocess = (e) => {
              if (!activeRef.current || isMuted) return;
              const inputData = e.inputBuffer.getChannelData(0);
              const pcmBlob = createPcmBlob(inputData);
              sessionPromiseRef.current?.then(session => {
                session.sendRealtimeInput({ media: pcmBlob });
              });
            };
            
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputCtx.destination);

            // Start Video Frame Stream
            startVideoStreaming();
          },
          onmessage: async (message: LiveServerMessage) => {
             // Handle Audio Output
             const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
             if (base64Audio) {
                if (outputCtx.state === 'suspended') await outputCtx.resume();
                
                nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputCtx.currentTime);
                
                const audioBuffer = await decodeAudioData(
                    base64ToUint8Array(base64Audio),
                    outputCtx,
                    24000,
                    1
                );
                
                const source = outputCtx.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(outputNode);
                source.addEventListener('ended', () => {
                    sourcesRef.current.delete(source);
                });
                
                source.start(nextStartTimeRef.current);
                nextStartTimeRef.current += audioBuffer.duration;
                sourcesRef.current.add(source);
             }
             
             // Handle Interruption
             if (message.serverContent?.interrupted) {
                 sourcesRef.current.forEach(s => s.stop());
                 sourcesRef.current.clear();
                 nextStartTimeRef.current = 0;
             }
          },
          onclose: () => {
            console.log('Gemini Live Closed');
            setIsConnected(false);
            activeRef.current = false;
          },
          onerror: (e) => {
            console.error('Gemini Live Error', e);
            setError("Connection Error");
            setIsConnected(false);
          }
        },
        config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }
            },
            systemInstruction: systemInstruction,
        }
      });

    } catch (err) {
      console.error(err);
      setError("Init Error");
      speak("Camera error.");
    }
  };

  const startVideoStreaming = () => {
    if (frameIntervalRef.current) clearInterval(frameIntervalRef.current);

    frameIntervalRef.current = window.setInterval(() => {
        if (!videoRef.current || !canvasRef.current || !activeRef.current) return;
        
        const video = videoRef.current;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        
        if (!ctx) return;

        // Resize canvas to match video
        canvas.width = video.videoWidth * 0.5; // Downscale for performance
        canvas.height = video.videoHeight * 0.5;
        
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        canvas.toBlob(async (blob) => {
            if (!blob) return;
            const base64Data = await blobToBase64(blob);
            sessionPromiseRef.current?.then(session => {
                session.sendRealtimeInput({
                    media: { data: base64Data, mimeType: 'image/jpeg' }
                });
            });
        }, 'image/jpeg', 0.6);

    }, 1000); 
  };

  useEffect(() => {
    // Ensure TTS is stopped on mount before we even try to init
    stopTTS();
    
    initializeSession();
    return () => {
        activeRef.current = false;
        if (frameIntervalRef.current) clearInterval(frameIntervalRef.current);
        stopAudio();
        // Close tracks
        if (videoRef.current && videoRef.current.srcObject) {
            const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
            tracks.forEach(t => t.stop());
        }
        inputAudioContextRef.current?.close();
        outputAudioContextRef.current?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);

  const toggleMute = () => {
      setIsMuted(!isMuted);
  };

  return (
    <div className="relative h-full w-full bg-eye-black flex flex-col">
      {/* Video Viewfinder */}
      <div className="flex-grow relative overflow-hidden">
        <video 
            ref={videoRef} 
            className="absolute inset-0 w-full h-full object-cover" 
            muted 
            playsInline 
        />
        <canvas ref={canvasRef} className="hidden" />
        
        {/* Overlay Status */}
        <div className="absolute top-4 left-4 right-4 z-10">
            <div className={`p-4 rounded-xl border-4 ${isConnected ? 'border-eye-yellow bg-black/50' : 'border-red-500 bg-red-900/80'} text-white font-bold text-xl text-center`}>
                {isConnected ? '● Live' : error ? `! ${error}` : '○ Connecting...'}
            </div>
        </div>
      </div>

      {/* Control Panel */}
      <div className="h-1/3 bg-eye-gray flex flex-col items-center justify-center p-6 space-y-4 border-t-4 border-eye-yellow">
        <button
            onClick={toggleMute}
            className={`w-full max-w-sm h-24 rounded-2xl flex items-center justify-center space-x-4 text-3xl font-bold border-4 transition-transform active:scale-95 ${
                isMuted ? 'bg-red-600 border-red-300 text-white' : 'bg-eye-yellow border-white text-eye-black'
            }`}
            aria-label={isMuted ? "Unmute" : "Mute"}
        >
            {isMuted ? <MicOff size={48} /> : <Mic size={48} />}
            <span>{isMuted ? "MIC OFF" : "ON AIR"}</span>
        </button>
      </div>
    </div>
  );
};

export default LiveVisualAssistant;
