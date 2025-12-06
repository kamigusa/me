import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Send, User, Bot, Loader2, Mic, Square, Link as LinkIcon } from 'lucide-react';
import { ChatMessage, Language } from '../types';
import { getSystemPrompt, strings } from '../utils/localization';
import { useGeminiTTS } from '../hooks/useGeminiTTS';
import { blobToBase64 } from '../utils/audioUtils';

interface FuturePrepGuideProps {
  apiKey: string;
  language: Language;
}

interface GroundingSource {
  title?: string;
  uri?: string;
}

interface ExtendedChatMessage extends ChatMessage {
  sources?: GroundingSource[];
}

const FuturePrepGuide: React.FC<FuturePrepGuideProps> = ({ apiKey, language }) => {
  const [messages, setMessages] = useState<ExtendedChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const initRef = useRef(false);
  
  // Voice Input Refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  
  // Use TTS hook for the waiting companion
  const { speak, stop } = useGeminiTTS(apiKey);
  const waitingIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (!initRef.current) {
        // Localized greeting
        const greetings: Record<Language, string> = {
            en: "Hello. I am here to help you prepare. What worries you the most?",
            ja: "こんにちは。不安なことや準備したいこと、なんでも話してください。",
            es: "Hola. Estoy aquí para ayudarte. ¿Qué es lo que más te preocupa?",
            zh: "你好。我在这里帮助你。你最担心什么？",
            fr: "Bonjour. Je suis là pour vous aider. Qu'est-ce qui vous inquiète le plus ?"
        };
        
        const greeting = greetings[language] || greetings['en'];
        setMessages([{
            id: 'welcome',
            role: 'model',
            text: greeting,
            timestamp: Date.now(),
        }]);
        speak(greeting);
        initRef.current = true;
    }
    // Cleanup on unmount
    return () => {
        stop();
        if (waitingIntervalRef.current) clearInterval(waitingIntervalRef.current);
    }
  }, [language, speak, stop]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const playBeep = (type: 'start' | 'end') => {
    try {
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
    } catch (e) {
        // Ignore audio errors
    }
  };

  const startWaitingCompanion = () => {
    const phrases = strings[language].waitingPhrases;
    let index = Math.floor(Math.random() * phrases.length);
    
    speak(phrases[index]);

    waitingIntervalRef.current = window.setInterval(() => {
        const nextIndex = Math.floor(Math.random() * phrases.length);
        speak(phrases[nextIndex]);
    }, 6000); 
  };

  const stopWaitingCompanion = () => {
      if (waitingIntervalRef.current) {
          clearInterval(waitingIntervalRef.current);
          waitingIntervalRef.current = null;
      }
      stop();
  };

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

        mediaRecorder.onstop = async () => {
             const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
             mediaRecorder.stream.getTracks().forEach(t => t.stop());
             await transcribeAudio(blob);
        };

        mediaRecorder.start();
        setIsRecording(true);
    } catch (e) {
        console.error("Mic error", e);
        speak(strings[language].errorMic);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
        playBeep('end');
        mediaRecorderRef.current.stop();
        setIsRecording(false);
    }
  };

  const transcribeAudio = async (audioBlob: Blob) => {
      setIsLoading(true);
      try {
          const base64Audio = await blobToBase64(audioBlob);
          const ai = new GoogleGenAI({ apiKey });
          
          const response = await ai.models.generateContent({
              model: 'gemini-2.5-flash',
              contents: {
                  parts: [
                      { inlineData: { mimeType: 'audio/webm', data: base64Audio } },
                      { text: `Transcribe this audio strictly in ${language}. Do not add commentary.` }
                  ]
              }
          });
          
          const text = response.text || "";
          if (text) {
              handleSend(text);
          }
      } catch (e) {
          console.error(e);
          speak("Transcription failed.");
      } finally {
          setIsLoading(false);
      }
  };

  const handleSend = async (manualText?: string) => {
    const textToSend = manualText || input;
    if (!textToSend.trim() || (isLoading && !manualText)) return;

    const userMsg: ExtendedChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: textToSend,
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    // Stop any previous speech and start waiting companion
    stop();
    startWaitingCompanion();

    try {
      const ai = new GoogleGenAI({ apiKey });
      const model = 'gemini-3-pro-preview';

      // Construct history without sources for API context if preferred, 
      // but passing simple text parts is standard.
      const history = messages.map(m => ({
          role: m.role,
          parts: [{ text: m.text }]
      }));
      
      const systemPrompt = getSystemPrompt(language, 'FUTURE');

      const response = await ai.models.generateContent({
        model: model,
        contents: [
            ...history,
            { role: 'user', parts: [{ text: userMsg.text }] }
        ],
        config: {
            systemInstruction: systemPrompt,
            tools: [{ googleSearch: {} }], // Enable Search Grounding
            thinkingConfig: { thinkingBudget: 2048 }
        }
      });

      const modelText = response.text || "...";
      
      // Extract grounding chunks if available
      const sources: GroundingSource[] = [];
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (chunks) {
          chunks.forEach((chunk: any) => {
              if (chunk.web) {
                  sources.push({ title: chunk.web.title, uri: chunk.web.uri });
              }
          });
      }

      const botMsg: ExtendedChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: modelText,
        timestamp: Date.now(),
        sources: sources
      };

      setMessages((prev) => [...prev, botMsg]);
      
      // Stop waiting filler and speak the result
      stopWaitingCompanion();
      speak(modelText);

    } catch (error) {
      console.error(error);
      const errorMsg: ExtendedChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: "Error.",
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, errorMsg]);
      stopWaitingCompanion();
      speak("Sorry, I had an error.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-eye-black text-white">
      {/* Header */}
      <div className="p-4 border-b border-eye-gray bg-eye-gray/30">
        <h2 className="text-2xl font-bold text-eye-yellow">Future Prep</h2>
      </div>

      {/* Chat Area */}
      <div className="flex-grow overflow-y-auto p-4 space-y-6">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[85%] p-5 rounded-2xl text-lg leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-eye-blue text-white rounded-tr-none'
                  : 'bg-eye-gray text-eye-yellow border-2 border-eye-yellow rounded-tl-none'
              }`}
            >
              <div className="flex items-center gap-2 mb-2 opacity-50 text-sm">
                {msg.role === 'user' ? <User size={16} /> : <Bot size={16} />}
                <span>{msg.role === 'user' ? 'You' : 'Eye'}</span>
              </div>
              {msg.text}
            </div>
            
            {/* Display Sources if any */}
            {msg.sources && msg.sources.length > 0 && (
                <div className="mt-2 max-w-[85%] bg-gray-900 border border-gray-700 rounded-lg p-3">
                    <p className="text-xs text-gray-400 mb-2 font-bold uppercase">{strings[language].sources}:</p>
                    <div className="flex flex-col gap-2">
                        {msg.sources.map((src, i) => (
                            <a 
                                key={i} 
                                href={src.uri} 
                                target="_blank" 
                                rel="noreferrer"
                                className="text-eye-blue text-sm underline truncate flex items-center gap-2"
                            >
                                <LinkIcon size={12} />
                                {src.title || src.uri}
                            </a>
                        ))}
                    </div>
                </div>
            )}
          </div>
        ))}
        {isLoading && (
            <div className="flex justify-start">
                <div className="bg-eye-gray p-4 rounded-2xl border border-eye-yellow flex items-center gap-3">
                    <Loader2 className="animate-spin text-eye-yellow" />
                    <span className="text-eye-yellow">{isRecording ? strings[language].listening : `${strings[language].thinking} (Wait & Talk)`}</span>
                </div>
            </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 bg-eye-gray border-t border-eye-yellow">
        <div className="flex gap-4">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="..."
            className="flex-grow bg-black text-white text-xl p-4 rounded-xl border-2 border-white focus:border-eye-yellow focus:ring-0 resize-none h-24"
            disabled={isRecording}
            onKeyDown={(e) => {
                if(e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                }
            }}
          />
          
          <div className="flex flex-col gap-2">
            {/* Mic Button */}
            <button
                onClick={isRecording ? stopRecording : startRecording}
                disabled={isLoading && !isRecording}
                className={`p-4 rounded-xl font-bold w-24 h-full flex flex-col items-center justify-center transition-all active:scale-95 border-2 ${
                    isRecording 
                    ? 'bg-red-600 text-white border-red-300 animate-pulse' 
                    : 'bg-gray-800 text-white border-white'
                }`}
                aria-label="Voice Input"
            >
                {isRecording ? <Square size={32} /> : <Mic size={32} />}
            </button>

            {/* Send Button */}
            {!isRecording && (
                <button
                    onClick={() => handleSend()}
                    disabled={isLoading || !input.trim()}
                    className="bg-eye-yellow text-black p-4 rounded-xl font-bold w-24 h-full flex flex-col items-center justify-center disabled:opacity-50 active:scale-95 transition-transform"
                    aria-label="Send"
                >
                    <Send size={32} />
                </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default FuturePrepGuide;