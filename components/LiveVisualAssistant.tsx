import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, FunctionDeclaration, Type } from '@google/genai';
import { createPcmBlob, base64ToUint8Array, decodeAudioData, blobToBase64 } from '../utils/audioUtils';
import { Mic, MicOff, AlertCircle, Utensils, Eye } from 'lucide-react';
import { Language, LiveModeVariant } from '../types';
import { getSystemPrompt } from '../utils/localization';

interface LiveVisualAssistantProps {
  apiKey: string;
  speak: (text: string) => void;
  stopTTS: () => void;
  language: Language;
  modeVariant: LiveModeVariant;
  onBack: () => void;
}

const LiveVisualAssistant: React.FC<LiveVisualAssistantProps> = ({ apiKey, speak, stopTTS, language, modeVariant, onBack }) => {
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
  const activeRef = useRef(false);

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

  const closeAppTool: FunctionDeclaration = {
    name: 'closeApp',
    description: 'Exits the live mode and returns to the home screen. Call this when the user says "stop", "exit", "quit", "go back", "return", or "end".',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  };

  const initializeSession = async () => {
    setError(null);
    try {
      stopTTS();

      const ai = new GoogleGenAI({ apiKey });
      
      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      const inputCtx = inputAudioContextRef.current;
      const outputCtx = outputAudioContextRef.current;
      const outputNode = outputCtx.createGain();
      outputNode.connect(outputCtx.destination);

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

      const systemInstruction = getSystemPrompt(language, 'LIVE', modeVariant);
      console.log("Live Instruction:", modeVariant, systemInstruction);

      sessionPromiseRef.current = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        callbacks: {
          onopen: () => {
            console.log('Gemini Live Connected');
            setIsConnected(true);
            activeRef.current = true;
            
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

            startVideoStreaming();
          },
          onmessage: async (message: LiveServerMessage) => {
             // Check for tool calls (voice commands to exit)
             if (message.toolCall) {
                for (const fc of message.toolCall.functionCalls) {
                    if (fc.name === 'closeApp') {
                        console.log("Voice command: Closing App");
                        // Send response to acknowledge (though we are closing)
                        sessionPromiseRef.current?.then(session => {
                            session.sendToolResponse({
                                functionResponses: {
                                    id: fc.id,
                                    name: fc.name,
                                    response: { result: "OK" }
                                }
                            });
                        });
                        // Trigger back navigation
                        onBack();
                        return;
                    }
                }
             }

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
            tools: [{ functionDeclarations: [closeAppTool] }],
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

    // If street mode, maybe slightly faster frame rate if needed, but 1fps is usually safe for stability.
    // However, for low latency danger checks, we rely on the prompt to process whatever it sees instantly.
    frameIntervalRef.current = window.setInterval(() => {
        if (!videoRef.current || !canvasRef.current || !activeRef.current) return;
        
        const video = videoRef.current;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        
        if (!ctx) return;

        canvas.width = video.videoWidth * 0.5;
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
    stopTTS();
    initializeSession();
    return () => {
        activeRef.current = false;
        if (frameIntervalRef.current) clearInterval(frameIntervalRef.current);
        stopAudio();
        if (videoRef.current && videoRef.current.srcObject) {
            const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
            tracks.forEach(t => t.stop());
        }
        inputAudioContextRef.current?.close();
        outputAudioContextRef.current?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey, modeVariant]);

  const toggleMute = () => {
      setIsMuted(!isMuted);
  };

  const getModeIcon = () => {
      switch(modeVariant) {
          case 'street': return <AlertCircle size={24} className="text-red-500 animate-pulse" />;
          case 'cooking': return <Utensils size={24} className="text-orange-500" />;
          default: return <Eye size={24} className="text-eye-blue" />;
      }
  };

  return (
    <div className="relative h-full w-full bg-eye-black flex flex-col">
      <div className="flex-grow relative overflow-hidden">
        <video 
            ref={videoRef} 
            className="absolute inset-0 w-full h-full object-cover" 
            muted 
            playsInline 
        />
        <canvas ref={canvasRef} className="hidden" />
        
        <div className="absolute top-4 left-4 right-4 z-10">
            <div className={`p-4 rounded-xl border-4 ${isConnected ? 'border-eye-yellow bg-black/50' : 'border-red-500 bg-red-900/80'} text-white font-bold text-xl flex items-center justify-center gap-3`}>
                {getModeIcon()}
                <span>
                    {isConnected 
                        ? (modeVariant === 'street' ? 'STREET / DANGER' : modeVariant === 'cooking' ? 'COOKING' : 'LIVE EYE') 
                        : error ? `! ${error}` : 'Connecting...'}
                </span>
            </div>
        </div>
      </div>

      <div className="h-1/3 bg-eye-gray flex flex-col items-center justify-center p-6 space-y-4 border-t-4 border-eye-yellow">
        <button
            onClick={toggleMute}
            className={`w-full max-w-sm h-24 rounded-2xl flex items-center justify-center space-x-4 text-3xl font-bold border-4 transition-transform active:scale-95 ${
                isMuted ? 'bg-red-600 border-red-300 text-white' : 'bg-eye-yellow border-white text-eye-black'
            }`}
        >
            {isMuted ? <MicOff size={48} /> : <Mic size={48} />}
            <span>{isMuted ? "MIC OFF" : "ON AIR"}</span>
        </button>
      </div>
    </div>
  );
};

export default LiveVisualAssistant;