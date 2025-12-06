import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Send, User, Bot, Loader2 } from 'lucide-react';
import { ChatMessage, Language } from '../types';
import { getSystemPrompt, strings } from '../utils/localization';
import { useGeminiTTS } from '../hooks/useGeminiTTS';

interface FuturePrepGuideProps {
  apiKey: string;
  language: Language;
}

const FuturePrepGuide: React.FC<FuturePrepGuideProps> = ({ apiKey, language }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const initRef = useRef(false);
  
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

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: input,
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
            thinkingConfig: { thinkingBudget: 2048 }
        }
      });

      const modelText = response.text || "...";

      const botMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: modelText,
        timestamp: Date.now(),
      };

      setMessages((prev) => [...prev, botMsg]);
      
      // Stop waiting filler and speak the result
      stopWaitingCompanion();
      speak(modelText);

    } catch (error) {
      console.error(error);
      const errorMsg: ChatMessage = {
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
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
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
          </div>
        ))}
        {isLoading && (
            <div className="flex justify-start">
                <div className="bg-eye-gray p-4 rounded-2xl border border-eye-yellow flex items-center gap-3">
                    <Loader2 className="animate-spin text-eye-yellow" />
                    <span className="text-eye-yellow">{strings[language].thinking} (Wait & Talk active)</span>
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
            onKeyDown={(e) => {
                if(e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                }
            }}
          />
          <button
            onClick={handleSend}
            disabled={isLoading || !input.trim()}
            className="bg-eye-yellow text-black p-4 rounded-xl font-bold w-24 flex flex-col items-center justify-center disabled:opacity-50 active:scale-95 transition-transform"
            aria-label="Send"
          >
            <Send size={32} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default FuturePrepGuide;