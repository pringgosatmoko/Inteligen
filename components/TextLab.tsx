
import React, { useState, useContext, useEffect, useRef } from 'react';
import { aiService } from '../services/gemini';
import { Message } from '../types';
import { ConfigContext } from '../App';

const TextLab: React.FC = () => {
  const { config } = useContext(ConfigContext);
  const [messages, setMessages] = useState<Message[]>(() => {
    const saved = localStorage.getItem('omni-chat-history');
    return saved ? JSON.parse(saved).map((m: any) => ({ ...m, timestamp: new Date(m.timestamp) })) : [];
  });
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    localStorage.setItem('omni-chat-history', JSON.stringify(messages));
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMsg: Message = { role: 'user', text: input, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const responseText = await aiService.generateText(
        input, 
        `Kamu adalah asisten AI dari Satmoko Studio. Gunakan model ${config.activeModel}.`,
        config
      );
      const modelMsg: Message = { role: 'model', text: responseText || 'No response.', timestamp: new Date() };
      setMessages(prev => [...prev, modelMsg]);
    } catch (error: any) {
      console.error(error);
      const errorMsg: Message = { 
        role: 'model', 
        text: `⚠️ ERROR: ${error.message}`, 
        timestamp: new Date() 
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="h-full flex flex-col gap-4">
      <div className="flex-1 satmoko-bg border border-white/5 rounded-[40px] overflow-hidden flex flex-col shadow-2xl relative">
        {/* Transparent dark overlay for readability */}
        <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-[1px]"></div>
        
        {/* Chat Header */}
        <div className="relative z-10 p-4 border-b border-white/10 bg-black/40 backdrop-blur-md flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className={`w-2.5 h-2.5 rounded-full ${isLoading ? 'bg-indigo-500 animate-pulse shadow-[0_0_10px_#4f46e5]' : 'bg-emerald-500 shadow-[0_0_10px_#10b981]'}`}></div>
            <div>
              <span className="text-xs font-black text-white uppercase tracking-widest">{config.activeModel}</span>
              <p className="text-[8px] text-slate-400 font-bold uppercase tracking-tighter">Satmoko Intelligence Unit</p>
            </div>
          </div>
          <button 
            onClick={() => { if(confirm('Clear history?')) setMessages([]); }}
            className="p-2 hover:bg-white/10 rounded-xl transition-colors text-slate-500 hover:text-white"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-4v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
          </button>
        </div>

        {/* Messages Area */}
        <div ref={chatContainerRef} className="relative z-10 flex-1 p-6 overflow-y-auto space-y-6 scroll-container scrollbar-none">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center opacity-40">
              <div className="w-20 h-20 rounded-full border border-white/10 flex items-center justify-center mb-4 bg-white/5">
                 <svg className="w-10 h-10 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>
              </div>
              <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white">System Standby</p>
              <p className="text-[9px] text-slate-400 mt-1">Satmoko AI ready for transmission...</p>
            </div>
          )}
          
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'} animate-in slide-in-from-bottom-2`}>
              <div className={`max-w-[85%] p-5 rounded-[28px] shadow-2xl ${
                m.role === 'user' 
                  ? 'bg-indigo-600 text-white rounded-tr-none shadow-indigo-600/20' 
                  : 'bg-black/60 border border-white/10 text-slate-100 rounded-tl-none backdrop-blur-xl'
              }`}>
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{m.text}</p>
                <div className="flex items-center justify-between mt-3 opacity-30 text-[8px] uppercase font-black tracking-widest">
                  <span>{m.role}</span>
                  <span>{m.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              </div>
            </div>
          ))}
          
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-black/40 border border-white/10 p-5 rounded-[28px] rounded-tl-none backdrop-blur-md">
                <div className="flex gap-2">
                  <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce delay-100"></div>
                  <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce delay-200"></div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Input Area */}
        <div className="relative z-10 p-6 bg-black/40 backdrop-blur-xl border-t border-white/10">
          <div className="relative">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder={`Kirim pesan ke ${config.activeModel}...`}
              className="w-full bg-black/40 border border-white/10 rounded-2xl px-6 py-4 text-sm focus:outline-none focus:border-indigo-500 transition-all pr-16 text-white placeholder:text-slate-600"
            />
            <button
              onClick={handleSend}
              disabled={isLoading || !input.trim()}
              className="absolute right-2 top-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-30 text-white p-3 rounded-xl transition-all shadow-xl shadow-indigo-600/20 active:scale-90"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TextLab;
