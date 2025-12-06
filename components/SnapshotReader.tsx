import React, { useRef, useState, useEffect } from 'react';
import { GoogleGenAI, Type } from '@google/genai';
import { Camera, RefreshCw, Volume2, StopCircle, Search, Mic } from 'lucide-react';
import { blobToBase64 } from '../utils/audioUtils';
import { Language } from '../types';
import { getSystemPrompt, strings } from '../utils/localization';

interface SnapshotReaderProps {
  apiKey: string;
  speak: (text: string) => void;
  stopSpeak: () => void;
  language: Language;
}

const SnapshotReader: React.FC<SnapshotReaderProps> = ({ apiKey, speak, stopSpeak, language }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const [streamActive, setStreamActive] = useState(false);

  // Waiting companion interval ref
  const waitingIntervalRef = useRef<number | null>(null);

  // Voice Command Refs
  const commandMediaRecorderRef = useRef<MediaRecorder | null>(null);
  const commandIntervalRef = useRef<number | null>(null);
  const isListeningRef = useRef(false);

  const handleSpeak = (text: string) => {
    setIsReading(true);
    speak(text);
  };

  const handleStopSpeak = () => {
    stopSpeak();
    setIsReading(false);
    if (waitingIntervalRef.current) {
        window.clearInterval(waitingIntervalRef.current);
        waitingIntervalRef.current = null;
    }
  };

  const startWaitingCompanion = () => {
    const phrases = strings[language].waitingPhrases;
    let index = Math.floor(Math.random() * phrases.length);
    
    // Speak first phrase immediately
    speak(phrases[index]);

    // Set interval to speak subsequent phrases if processing takes long
    waitingIntervalRef.current = window.setInterval(() => {
        index = (index + 1) % phrases.length; // Rotate or pick random
        // Randomly pick next to avoid repetition order
        const nextIndex = Math.floor(Math.random() * phrases.length);
        speak(phrases[nextIndex]);
    }, 6000); // Speak every 6 seconds
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: true // Request audio for voice commands
      });
      if (videoRef.current) {
        // Use only video track for the video element
        const videoTrack = stream.getVideoTracks()[0];
        const mediaStream = new MediaStream([videoTrack]);
        videoRef.current.srcObject = mediaStream;
        await videoRef.current.play();
        setStreamActive(true);
        
        // Start voice command loop using the audio track
        startVoiceCommandLoop(stream);
      }
    } catch (e) {
      console.error("Camera error", e);
      setAnalysis(strings[language].errorCamera);
      speak(strings[language].errorCamera);
    }
  };

  const startVoiceCommandLoop = (stream: MediaStream) => {
      // Create a separate recorder for commands
      if (commandIntervalRef.current) clearInterval(commandIntervalRef.current);
      isListeningRef.current = true;

      // Check loop every 2.5 seconds
      commandIntervalRef.current = window.setInterval(async () => {
          if (!isListeningRef.current || isProcessing || imagePreview) return;
          
          try {
              const mediaRecorder = new MediaRecorder(stream);
              const chunks: Blob[] = [];
              
              mediaRecorder.ondataavailable = (e) => {
                  if (e.data.size > 0) chunks.push(e.data);
              };

              mediaRecorder.onstop = async () => {
                  if (!isListeningRef.current || isProcessing || imagePreview) return;
                  const blob = new Blob(chunks, { type: 'audio/webm' });
                  await checkVoiceCommand(blob);
              };

              mediaRecorder.start();
              setTimeout(() => {
                  if (mediaRecorder.state === 'recording') mediaRecorder.stop();
              }, 1500); // Record for 1.5s
          } catch (e) {
              console.error("Voice command loop error", e);
          }
      }, 3000);
  };

  const stopVoiceCommandLoop = () => {
      isListeningRef.current = false;
      if (commandIntervalRef.current) {
          clearInterval(commandIntervalRef.current);
          commandIntervalRef.current = null;
      }
  };

  const checkVoiceCommand = async (audioBlob: Blob) => {
      try {
          const base64Audio = await blobToBase64(audioBlob);
          const ai = new GoogleGenAI({ apiKey });
          
          const response = await ai.models.generateContent({
              model: 'gemini-2.5-flash',
              contents: {
                  parts: [
                      { inlineData: { mimeType: 'audio/webm', data: base64Audio } },
                      { text: `Detect if user wants to take a photo. Keywords: Read, Photo, Snap, 撮って, 読んで, 撮影. Return JSON: { "take_photo": boolean }` }
                  ]
              },
              config: {
                  responseMimeType: "application/json",
                  responseSchema: {
                      type: Type.OBJECT,
                      properties: {
                          take_photo: { type: Type.BOOLEAN }
                      }
                  }
              }
          });

          const result = JSON.parse(response.text || '{}');
          if (result.take_photo) {
              console.log("Voice Command Detected: Take Photo");
              stopVoiceCommandLoop(); // Stop listening while processing
              takeSnapshot();
          }

      } catch (e) {
          // Ignore errors in loop
      }
  };

  const takeSnapshot = async () => {
    if (!videoRef.current) return;
    
    stopVoiceCommandLoop();
    
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    ctx.drawImage(videoRef.current, 0, 0);
    
    canvas.toBlob(async (blob) => {
        if (!blob) return;
        const base64 = await blobToBase64(blob);
        setImagePreview(`data:image/jpeg;base64,${base64}`);
        analyzeImage(base64);
    }, 'image/jpeg', 0.9);
  };

  const analyzeImage = async (base64Data: string) => {
    setIsProcessing(true);
    setAnalysis(strings[language].processing);
    
    // START WAITING COMPANION
    startWaitingCompanion();
    
    try {
        const ai = new GoogleGenAI({ apiKey });
        const prompt = getSystemPrompt(language, 'SNAPSHOT');

        // Added googleSearch tool to the request
        const response = await ai.models.generateContent({
            model: 'gemini-3-pro-image-preview',
            contents: {
                parts: [
                    { inlineData: { mimeType: 'image/jpeg', data: base64Data } },
                    { text: prompt }
                ]
            },
            config: {
                tools: [{ googleSearch: {} }],
                // Note: No responseMimeType when using tools
            }
        });

        // The model will automatically integrate search results into the text.
        // If specific grounding metadata is needed (urls), it is in response.candidates[0].groundingMetadata
        const text = response.text || "No result.";
        
        // STOP WAITING COMPANION (by clearing interval and starting new speech)
        if (waitingIntervalRef.current) {
            window.clearInterval(waitingIntervalRef.current);
            waitingIntervalRef.current = null;
        }

        setAnalysis(text);
        // Add a small delay/prefix to smooth transition? 
        // No, directly reading the result is best.
        // We use speak() which auto-cancels the current waiting phrase.
        handleSpeak(text);

    } catch (e) {
        console.error(e);
        const errText = "Error analyzing image.";
        setAnalysis(errText);
        speak(errText);
    } finally {
        setIsProcessing(false);
        if (waitingIntervalRef.current) {
            window.clearInterval(waitingIntervalRef.current);
            waitingIntervalRef.current = null;
        }
    }
  };

  const reset = () => {
    setImagePreview(null);
    setAnalysis("");
    handleStopSpeak();
    // Restart camera if needed
    if (!streamActive) {
        startCamera();
    } else {
        // Resume voice loop if we have the stream
         // Actually simpler to just restart entire camera flow to ensure consistency
         // But stream might be closed. Let's just re-init startCamera to be safe
         startCamera();
    }
  };

  React.useEffect(() => {
    startCamera();
    return () => {
        const stream = videoRef.current?.srcObject as MediaStream;
        stream?.getTracks().forEach(t => t.stop());
        handleStopSpeak();
        stopVoiceCommandLoop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="h-full flex flex-col bg-eye-black">
      <div className="relative flex-grow bg-gray-900 overflow-hidden">
        {/* Viewport */}
        <video 
            ref={videoRef} 
            className={`w-full h-full object-contain ${imagePreview ? 'hidden' : 'block'}`} 
            playsInline 
            muted 
        />
        {imagePreview && (
            <img 
                src={imagePreview} 
                alt="Captured" 
                className="w-full h-full object-contain" 
            />
        )}
        
        {/* Shutter Button (Full Screen Overlay when inactive) */}
        {!imagePreview && (
            <button 
                onClick={takeSnapshot}
                className="absolute inset-0 flex items-end justify-center pb-12 bg-transparent z-10"
                aria-label="Take Photo"
            >
                <div className="relative">
                    {/* Visual indicator for voice listening */}
                    <div className="absolute -top-12 left-1/2 transform -translate-x-1/2 flex items-center gap-2 text-eye-yellow opacity-80 animate-pulse">
                         <Mic size={20} />
                         <span className="text-sm font-bold bg-black/50 px-2 rounded">Listening...</span>
                    </div>

                    <div className="bg-eye-yellow rounded-full p-8 border-4 border-white shadow-lg active:scale-95 transition-transform flex flex-col items-center">
                        <Camera size={64} className="text-black" />
                        <div className="mt-2 text-black font-bold text-sm bg-eye-yellow px-2 rounded">
                            + Web Search
                        </div>
                    </div>
                </div>
            </button>
        )}
      </div>

      {/* Result Area */}
      {imagePreview && (
        <div className="h-1/2 flex flex-col bg-eye-gray border-t-4 border-eye-yellow">
            <div className="flex-grow overflow-y-auto p-6">
                {isProcessing ? (
                    <div className="flex flex-col items-center gap-4 text-eye-yellow">
                        <div className="flex items-center gap-4 text-2xl font-bold animate-pulse">
                             <RefreshCw className="animate-spin" size={32} />
                             {strings[language].processing}
                        </div>
                        <p className="text-white text-lg opacity-80 text-center animate-pulse">
                            (Playing waiting companion...)
                        </p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        <p className="text-xl md:text-2xl leading-relaxed text-white whitespace-pre-wrap">
                            {analysis}
                        </p>
                    </div>
                )}
            </div>
            
            <div className="p-4 flex gap-4 border-t border-gray-600">
                <button 
                    onClick={reset}
                    className="flex-1 bg-white text-black font-bold py-6 rounded-xl text-xl flex items-center justify-center gap-2"
                >
                    <RefreshCw /> {strings[language].back}
                </button>
                <button 
                    onClick={() => isReading ? handleStopSpeak() : handleSpeak(analysis)}
                    disabled={isProcessing}
                    className={`flex-1 font-bold py-6 rounded-xl text-xl flex items-center justify-center gap-2 disabled:opacity-50 ${isReading ? 'bg-eye-yellow text-black' : 'bg-eye-blue text-white'}`}
                >
                    {isReading ? <><StopCircle /> Stop</> : <><Volume2 /> Read</>}
                </button>
            </div>
        </div>
      )}
    </div>
  );
};

export default SnapshotReader;