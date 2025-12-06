import React, { useRef, useEffect, useState } from 'react';
import { Camera, EyeOff, Mic } from 'lucide-react';
import { GoogleGenAI, Type } from '@google/genai';
import { blobToBase64 } from '../utils/audioUtils';
import { Language } from '../types';
import { strings } from '../utils/localization';

interface GlaucomaSimulatorProps {
  apiKey: string;
  language: Language;
  speak: (text: string) => void;
  stopTTS: () => void;
}

const GlaucomaSimulator: React.FC<GlaucomaSimulatorProps> = ({ apiKey, language, speak, stopTTS }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [severity, setSeverity] = useState<number>(0); // 0 to 4
  const severityRef = useRef(0);
  const animationFrameRef = useRef<number>(0);
  
  // Voice Command Refs
  const commandIntervalRef = useRef<number | null>(null);
  const isListeningRef = useRef(false);

  useEffect(() => {
    severityRef.current = severity;
  }, [severity]);

  const getSeverityDescription = (level: number) => {
    switch (level) {
      case 0: return strings[language].simNormal;
      case 1: return strings[language].simStage1;
      case 2: return strings[language].simStage2;
      case 3: return strings[language].simStage3;
      case 4: return strings[language].simStage4;
      default: return "";
    }
  };

  const handleSeverityChange = (newSeverity: number) => {
    // Clamp between 0 and 4
    const clamped = Math.max(0, Math.min(4, newSeverity));
    if (clamped !== severity) {
        setSeverity(clamped);
        stopTTS();
        speak(getSeverityDescription(clamped));
    }
  };

  useEffect(() => {
    // Speak initial intro
    speak(strings[language].glaucomaSimStart);
    
    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: true // Request audio for voice control
        });
        if (videoRef.current) {
          // Bind video stream
          const videoTrack = stream.getVideoTracks()[0];
          videoRef.current.srcObject = new MediaStream([videoTrack]);
          await videoRef.current.play();

          // Start Voice Loop using the audio track
          startVoiceControlLoop(stream);
        }
      } catch (e) {
        console.error("Camera error", e);
        speak(strings[language].errorCamera);
      }
    };

    startCamera();

    return () => {
      const stream = videoRef.current?.srcObject as MediaStream;
      stream?.getTracks().forEach(t => t.stop());
      cancelAnimationFrame(animationFrameRef.current);
      if (commandIntervalRef.current) clearInterval(commandIntervalRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startVoiceControlLoop = (stream: MediaStream) => {
      if (commandIntervalRef.current) clearInterval(commandIntervalRef.current);
      isListeningRef.current = true;

      // Check loop every 3 seconds
      commandIntervalRef.current = window.setInterval(async () => {
          if (!isListeningRef.current) return;
          
          try {
              const mediaRecorder = new MediaRecorder(stream);
              const chunks: Blob[] = [];
              
              mediaRecorder.ondataavailable = (e) => {
                  if (e.data.size > 0) chunks.push(e.data);
              };

              mediaRecorder.onstop = async () => {
                  if (!isListeningRef.current) return;
                  const blob = new Blob(chunks, { type: 'audio/webm' });
                  await checkVoiceCommand(blob);
              };

              mediaRecorder.start();
              setTimeout(() => {
                  if (mediaRecorder.state === 'recording') mediaRecorder.stop();
              }, 1500); // Record for 1.5s
          } catch (e) {
              // Ignore errors
          }
      }, 3000);
  };

  const checkVoiceCommand = async (audioBlob: Blob) => {
      try {
          const base64Audio = await blobToBase64(audioBlob);
          const ai = new GoogleGenAI({ apiKey });
          
          const currentStage = severityRef.current;

          const response = await ai.models.generateContent({
              model: 'gemini-2.5-flash',
              contents: {
                  parts: [
                      { inlineData: { mimeType: 'audio/webm', data: base64Audio } },
                      { text: `
                        Control Glaucoma Simulator.
                        Current Stage: ${currentStage} (0=Normal, 4=Severe/Blind).
                        Language: ${language}.
                        
                        Commands:
                        - "Stage 1", "Initial", "Start" -> 1
                        - "Stage 2", "Middle" -> 2
                        - "Stage 3", "Advanced" -> 3
                        - "Stage 4", "Severe", "Blind" -> 4
                        - "Normal", "Reset", "Clear", "Stage 0" -> 0
                        - "Next", "Worse", "Darker", "More" -> ${currentStage + 1}
                        - "Previous", "Back", "Better", "Lighter" -> ${currentStage - 1}
                        
                        If command unclear, return current stage.
                        Return ONLY JSON: { "target_stage": number }
                      ` }
                  ]
              },
              config: {
                  responseMimeType: "application/json",
                  responseSchema: {
                      type: Type.OBJECT,
                      properties: {
                          target_stage: { type: Type.INTEGER }
                      }
                  }
              }
          });

          const result = JSON.parse(response.text || '{}');
          if (typeof result.target_stage === 'number') {
              handleSeverityChange(result.target_stage);
          }

      } catch (e) {
          // Ignore
      }
  };

  useEffect(() => {
    const render = () => {
      if (!videoRef.current || !canvasRef.current) return;
      
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      
      if (!ctx || video.readyState !== 4) {
        animationFrameRef.current = requestAnimationFrame(render);
        return;
      }

      // Match canvas to video dimensions
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      // Draw original video
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      // Apply Glaucoma Simulation Filters
      if (severity > 0) {
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        // Radius decreases as severity increases. 
        // Normal (0) -> No mask
        // Stage 4 -> Very small hole
        const maxRadius = Math.max(canvas.width, canvas.height) * 0.8;
        const visibleRadius = maxRadius * (1 - (severity * 0.22)); // 1->0.78, 2->0.56, 3->0.34, 4->0.12

        // Create radial gradient for tunnel vision
        const gradient = ctx.createRadialGradient(centerX, centerY, visibleRadius * 0.5, centerX, centerY, visibleRadius);
        
        // Transparent center, black edges
        gradient.addColorStop(0, 'rgba(0,0,0,0)');
        // Blur transition
        gradient.addColorStop(0.8, 'rgba(0,0,0,0.8)'); 
        gradient.addColorStop(1, 'rgba(0,0,0,1)');

        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Contrast reduction for higher stages
        if (severity >= 2) {
            ctx.fillStyle = `rgba(0,0,0,${(severity - 1) * 0.15})`; // Darken overall
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
      }
      
      animationFrameRef.current = requestAnimationFrame(render);
    };

    render();
  }, [severity]);

  return (
    <div className="h-full w-full bg-eye-black flex flex-col relative">
      <div className="flex-grow relative overflow-hidden bg-black">
        <video 
            ref={videoRef} 
            className="hidden" // Hide raw video, show canvas
            muted 
            playsInline 
        />
        <canvas 
            ref={canvasRef} 
            className="absolute inset-0 w-full h-full object-cover" 
        />
        
        <div className="absolute top-4 left-4 right-4 z-10 flex flex-col items-center">
             <div className="bg-black/70 text-eye-yellow border border-eye-yellow p-4 rounded-xl text-center shadow-lg">
                 <h2 className="text-xl font-bold flex items-center justify-center gap-2">
                     <EyeOff /> Stage {severity}
                 </h2>
                 <p className="text-white text-sm mt-1">{getSeverityDescription(severity)}</p>
             </div>
             <div className="mt-2 flex items-center gap-2 text-red-500 animate-pulse bg-black/50 px-3 py-1 rounded-full">
                 <Mic size={16} />
                 <span className="text-xs font-bold uppercase">Voice Control Active</span>
             </div>
        </div>
      </div>

      <div className="h-1/4 bg-eye-gray border-t-4 border-eye-yellow p-6 flex flex-col justify-center space-y-6">
        <div className="flex justify-between text-white font-bold px-2">
             <span>Normal</span>
             <span>Blindness</span>
        </div>
        <input 
            type="range" 
            min="0" 
            max="4" 
            step="1"
            value={severity}
            onChange={(e) => handleSeverityChange(parseInt(e.target.value))}
            className="w-full h-16 accent-eye-yellow bg-gray-700 rounded-full appearance-none outline-none border-4 border-white"
        />
        <div className="flex justify-around">
            {[0, 1, 2, 3, 4].map(s => (
                <button 
                    key={s}
                    onClick={() => handleSeverityChange(s)}
                    className={`w-12 h-12 rounded-full font-bold text-xl transition-transform active:scale-95 ${severity === s ? 'bg-eye-yellow text-black scale-110' : 'bg-gray-600 text-white'}`}
                >
                    {s}
                </button>
            ))}
        </div>
      </div>
    </div>
  );
};

export default GlaucomaSimulator;