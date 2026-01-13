
import React, { useState, useEffect, useContext, useRef } from 'react';
import { ConfigContext } from '../App';
import { dbService } from '../services/supabase';
import { ChatMessage } from '../types';

const SupportChat: React.FC = () => {
  const { user } = useContext(ConfigContext);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const loadHistory = async () => {
      if (!user?.id) return;
      const history = await dbService.getChatHistory(user.id, false);
      setMessages(history);
      setIsLoading(false);
    };
    loadHistory();
  }, [user?.id]);

  useEffect(() => {
    const sub = dbService.subscribeToChat(
      (msg) => {
        const isFromMe = msg.senderId === user?.id;
        const isForMe = msg.targetId === user?.id;
        if (isFromMe || isForMe) {
          setMessages(prev => {
            if (prev.some(p => p.id === msg.id)) return prev;
            return [...prev, msg];
          });
        }
      },
      (deletedId) => {
        setMessages(prev => prev.filter(m => m.id !== deletedId));
      }
    );
    return () => { sub.unsubscribe(); };
  }, [user?.id]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleDelete = async (msgId: string) => {
    if (window.confirm("Hapus pesan ini?")) {
      try {
        await dbService.deleteChatMessage(msgId);
        setMessages(prev => prev.filter(m => m.id !== msgId));
      } catch (e: any) { alert(e.message); }
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => setSelectedImage(ev.target?.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleSend = async () => {
    if (!input.trim() && !selectedImage) return;
    setIsSending(true);
    const msg: ChatMessage = {
      id: Math.random().toString(36).substr(2, 9),
      senderId: user?.id,
      senderEmail: user?.email,
      text: input,
      timestamp: Date.now(),
      targetId: 'admin',
      imageUrl: selectedImage || undefined
    };
    setMessages(prev => [...prev, msg]);
    await dbService.sendChatMessage(msg);
    setInput('');
    setSelectedImage(null);
    setIsSending(false);
  };

  return (
    <div className="h-full flex flex-col bg-[#0b141a] border border-white/5 rounded-[32px] overflow-hidden shadow-2xl animate-in fade-in duration-500">
      <div className="px-5 py-3 border-b border-white/5 bg-[#202c33]/50 backdrop-blur-md flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-indigo-600 flex items-center justify-center text-white shadow-lg">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth={2.5} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"/></svg>
          </div>
          <div className="leading-tight">
            <h2 className="text-[12px] font-black uppercase tracking-widest text-white">Satmoko Support</h2>
            <p className="text-[8px] text-emerald-500 font-black uppercase tracking-widest">Live Agent Connection</p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-2 scrollbar-none bg-[#0b141a]">
        {messages.map((m) => {
          const isMe = m.senderId === user?.id;
          return (
            <div key={m.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'} group`}>
              <div className={`relative max-w-[85%] px-3 py-1.5 rounded-xl shadow-sm ${isMe ? 'bg-[#005c4b] text-white rounded-tr-none' : 'bg-[#202c33] text-slate-100 rounded-tl-none border border-white/5'}`}>
                {m.imageUrl && (
                  <div className="mb-1.5 max-w-[220px] overflow-hidden rounded-lg border border-white/10">
                    <img src={m.imageUrl} className="w-full h-auto object-cover" alt="attachment" />
                  </div>
                )}
                <p className="text-[12px] leading-snug whitespace-pre-wrap">{m.text}</p>
                <div className="flex items-center justify-end gap-2 mt-0.5 opacity-40">
                  <button onClick={() => handleDelete(m.id)} className="opacity-0 group-hover:opacity-100 transition-opacity">
                    <svg className="w-2.5 h-2.5 hover:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-4v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                  </button>
                  <p className="text-[7px] font-bold uppercase">{new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={chatEndRef} />
      </div>

      <div className="p-3 bg-[#111b21] border-t border-white/5 space-y-2">
        {selectedImage && (
          <div className="relative inline-block ml-2 mb-1">
             <img src={selectedImage} className="w-16 h-16 object-cover rounded-lg border border-indigo-500 shadow-xl" />
             <button onClick={() => setSelectedImage(null)} className="absolute -top-1.5 -right-1.5 bg-red-600 text-white rounded-full p-0.5"><svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth={3} d="M6 18L18 6M6 6l12 12"/></svg></button>
          </div>
        )}
        <div className="flex items-center gap-2">
          <input type="file" ref={fileInputRef} onChange={handleFileSelect} accept="image/*" className="hidden" />
          <button onClick={() => fileInputRef.current?.click()} className="p-2 text-slate-400 hover:text-white transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"/></svg>
          </button>
          <input 
            type="text" value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Ketik pesan..."
            className="flex-1 bg-[#2a3942] border-none rounded-xl px-4 py-2 text-[12px] text-white focus:ring-0 outline-none placeholder:text-slate-500"
          />
          <button 
            onClick={handleSend}
            disabled={isSending || (!input.trim() && !selectedImage)}
            className="text-indigo-500 hover:text-indigo-400 p-2 disabled:opacity-20 transition-all active:scale-90"
          >
            <svg className="w-6 h-6 rotate-45" fill="currentColor" viewBox="0 0 24 24"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>
          </button>
        </div>
      </div>
    </div>
  );
};

export default SupportChat;
