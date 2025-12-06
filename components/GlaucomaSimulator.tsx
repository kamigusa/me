import React, { useRef, useEffect, useState } from 'react';
import { Camera, EyeOff } from 'lucide-react';
import { Language } from '../types';
import { strings } from '../utils/localization';

interface GlaucomaSimulatorProps {
  language: Language;
  speak: (text: string) => void;
  stopTTS: () => void;
}

const GlaucomaSimulator: React.FC<GlaucomaSimulatorProps> = ({ language, speak, stopTTS }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [severity, setSeverity] = useState<number>(0); // 0 to 4
  const animationFrameRef = useRef<number>(0);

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
    setSeverity(newSeverity);
    stopTTS();
    speak(getSeverityDescription(newSeverity));
  };

  useEffect(() => {
    // Speak initial intro
    speak(strings[language].glaucomaSimStart);
    
    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } }
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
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
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
        
        <div className="absolute top-4 left-4 right-4 z-10">
             <div className="bg-black/70 text-eye-yellow border border-eye-yellow p-4 rounded-xl text-center">
                 <h2 className="text-xl font-bold flex items-center justify-center gap-2">
                     <EyeOff /> Stage {severity}
                 </h2>
                 <p className="text-white text-sm mt-1">{getSeverityDescription(severity)}</p>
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
                    className={`w-12 h-12 rounded-full font-bold text-xl ${severity === s ? 'bg-eye-yellow text-black scale-110' : 'bg-gray-600 text-white'}`}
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