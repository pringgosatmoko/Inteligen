
import React, { useState, useEffect, useMemo, useContext, useRef } from 'react';
import { dbService } from '../services/supabase';
import { LiveStreamData, UserProfile, AccountStatus, ChatMessage } from '../types';
import { ConfigContext } from '../App';
import { decodeBase64, convertAudioToPCM } from '../audio-utils';

const AdminPanel: React.FC = () => {
  const { user } = useContext(ConfigContext);
  const [activeFeeds, setActiveFeeds] = useState<Record<string, LiveStreamData>>({});
  const [allProfiles, setAllProfiles] = useState<UserProfile[]>([]);
  const [activeTab, setActiveTab] = useState<'surveillance' | 'members' | 'communications' | 'system'>('surveillance');
  
  const [chatQueues, setChatQueues] = useState<Record<string, ChatMessage[]>>({});
  const [activeChatUserId, setActiveChatUserId] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [brightness, setBrightness] = useState(1.4);
  const [isMicEnabled, setIsMicEnabled] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isMasterBroadcastOn, setIsMasterBroadcastOn] = useState(false);

  // Audio Refs
  const audioContextRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const nextAudioTimeRef = useRef<number>(0);
  
  const surveillanceSubRef = useRef<any>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const chatFileInputRef = useRef<HTMLInputElement>(null);

  const refreshProfiles = async () => {
    setIsRefreshing(true);
    try {
      const data = await dbService.getAllProfiles();
      setAllProfiles(data || []);
    } catch (e: any) { console.error(e); }
    finally { setIsRefreshing(false); }
  };

  useEffect(() => {
    const loadGlobalHistory = async () => {
      if (!user?.id) return;
      const history = await dbService.getChatHistory(user.id, true);
      const queues: Record<string, ChatMessage[]> = {};
      history.forEach(msg => {
        const conversationId = msg.senderId === user.id ? msg.targetId : msg.senderId;
        if (conversationId && conversationId !== 'admin') {
          if (!queues[conversationId]) queues[conversationId] = [];
          queues[conversationId].push(msg);
        }
      });
      setChatQueues(queues);
    };
    loadGlobalHistory();
  }, [user?.id]);

  useEffect(() => {
    const subChat = dbService.subscribeToChat(
      (msg) => {
        const isFromMe = msg.senderId === user?.id;
        const isForAdmin = msg.targetId === 'admin' || msg.targetId === user?.id;
        if (!isFromMe && !isForAdmin) return;
        const conversationId = isFromMe ? msg.targetId : msg.senderId;
        if (!conversationId || conversationId === 'admin') return;
        setChatQueues(prev => {
          const queue = prev[conversationId] || [];
          if (queue.some(q => q.id === msg.id)) return prev;
          return { ...prev, [conversationId]: [...queue, msg] };
        });
      },
      (deletedId) => {
        setChatQueues(prev => {
          const next = { ...prev };
          Object.keys(next).forEach(uid => {
            next[uid] = next[uid].filter(m => m.id !== deletedId);
          });
          return next;
        });
      }
    );

    if (!surveillanceSubRef.current) {
      surveillanceSubRef.current = dbService.subscribeToSurveillance(async (data: LiveStreamData) => {
        if (!data.userId) return;
        setActiveFeeds(prev => ({ ...prev, [data.userId]: data }));
        
        // AUDIO PLAYBACK ENGINE (FIXED SILENCE & BOOSTED)
        if (isMicEnabled && data.audio && data.userId === selectedUserId) {
          try {
            if (!audioContextRef.current) {
              audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
              gainNodeRef.current = audioContextRef.current.createGain();
              gainNodeRef.current.gain.value = 2.5; // BOOST SUARA 2.5X
              gainNodeRef.current.connect(audioContextRef.current.destination);
            }
            
            if (audioContextRef.current.state === 'suspended') {
              await audioContextRef.current.resume();
            }

            const pcm = decodeBase64(data.audio);
            const buffer = await convertAudioToPCM(pcm, audioContextRef.current, 16000, 1);
            const source = audioContextRef.current.createBufferSource();
            source.buffer = buffer;
            source.connect(gainNodeRef.current!);
            
            const currentTime = audioContextRef.current.currentTime;
            if (nextAudioTimeRef.current < currentTime) {
              nextAudioTimeRef.current = currentTime + 0.05; // Sedikit buffer agar tidak clicking
            }
            source.start(nextAudioTimeRef.current);
            nextAudioTimeRef.current += buffer.duration;
          } catch (err) {
            console.error("Audio Engine Error:", err);
          }
        }
      });
    }

    const interval = setInterval(() => {
      const now = Date.now();
      setActiveFeeds(prev => {
        const next = { ...prev };
        Object.keys(next).forEach(id => {
          if (now - next[id].timestamp > 15000) {
            if (selectedUserId === id) handleDeselectTarget();
            delete next[id];
          }
        });
        return next;
      });
    }, 4000);

    return () => { subChat.unsubscribe(); clearInterval(interval); };
  }, [user?.id, selectedUserId, isMicEnabled]);

  const toggleMic = async () => {
    const nextState = !isMicEnabled;
    setIsMicEnabled(nextState);
    if (nextState) {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
        gainNodeRef.current = audioContextRef.current.createGain();
        gainNodeRef.current.gain.value = 2.5; 
        gainNodeRef.current.connect(audioContextRef.current.destination);
      }
      await audioContextRef.current.resume();
      nextAudioTimeRef.current = audioContextRef.current.currentTime;
    }
  };

  // Rest of functions...
  const handleSwitchCamera = () => { if (selectedUserId) dbService.sendCommand(selectedUserId, 'SWITCH_CAMERA'); };
  const handleTakeSnapshot = () => { if (selectedUserId) dbService.sendCommand(selectedUserId, 'TAKE_HQ_SNAPSHOT'); };
  const toggleMasterBroadcast = () => {
    const newState = !isMasterBroadcastOn;
    setIsMasterBroadcastOn(newState);
    dbService.sendCommand('ALL', newState ? 'START_GLOBAL_MONITOR' : 'STOP_GLOBAL_MONITOR');
  };

  const downloadCSV = () => {
    const headers = ['ID', 'Email', 'Role', 'Status', 'Last Active'];
    const rows = allProfiles.map(p => [p.id, p.email, p.role, p.status, new Date(p.last_active).toLocaleString()]);
    const csvContent = "data:text/csv;charset=utf-8," + [headers, ...rows].map(e => e.join(",")).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `satmoko_nodes_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const backupJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(allProfiles, null, 2));
    const dl = document.createElement('a');
    dl.setAttribute("href", dataStr);
    dl.setAttribute("download", `satmoko_backup_${Date.now()}.json`);
    dl.click();
  };

  const restoreJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const profiles = JSON.parse(ev.target?.result as string);
        if (Array.isArray(profiles) && window.confirm(`Restore ${profiles.length} profiles?`)) {
          await dbService.bulkUpsertProfiles(profiles);
          alert("Restore Success!");
          refreshProfiles();
        }
      } catch (err) { alert("Invalid JSON"); }
    };
    reader.readAsText(file);
  };

  const handleDeleteChatMessage = async (msgId: string) => {
    if (window.confirm("Hapus pesan ini?")) {
      try {
        await dbService.deleteChatMessage(msgId);
        setChatQueues(prev => {
          const next = { ...prev };
          if (activeChatUserId) next[activeChatUserId] = next[activeChatUserId].filter(m => m.id !== msgId);
          return next;
        });
      } catch (e: any) { alert(e.message); }
    }
  };

  const sendAdminReply = async () => {
    if (!activeChatUserId || (!chatInput.trim() && !selectedImage)) return;
    setIsSending(true);
    const msg: ChatMessage = {
      id: Math.random().toString(36).substr(2, 9),
      senderId: user?.id,
      senderEmail: user?.email,
      text: chatInput,
      timestamp: Date.now(),
      targetId: activeChatUserId,
      imageUrl: selectedImage || undefined
    };
    setChatQueues(prev => {
      const q = prev[activeChatUserId] || [];
      return { ...prev, [activeChatUserId]: [...q, msg] };
    });
    await dbService.sendChatMessage(msg);
    setChatInput('');
    setSelectedImage(null);
    setIsSending(false);
  };

  const startChatWithUser = (p: UserProfile) => { setActiveChatUserId(p.id); setActiveTab('communications'); };
  const handleUpdateStatus = async (uid: string, s: AccountStatus) => {
    setIsActionLoading(uid);
    try { await dbService.updateAccountStatus(uid, s); refreshProfiles(); } catch(e:any){alert(e.message)} finally{setIsActionLoading(null)}
  };
  const handleDeleteProfile = async (uid: string) => {
    if (confirm("Hapus permanen?")) { setIsActionLoading(uid); try { await dbService.deleteProfile(uid); refreshProfiles(); } catch(e:any){alert(e.message)} finally{setIsActionLoading(null)} }
  };

  const handleDeselectTarget = () => { setSelectedUserId(null); setIsFullScreen(false); };
  useEffect(() => { refreshProfiles(); }, []);

  const filteredProfiles = useMemo(() => allProfiles.filter(p => p.email.toLowerCase().includes(searchQuery.toLowerCase())), [allProfiles, searchQuery]);
  const activeFeedList = useMemo(() => Object.values(activeFeeds) as LiveStreamData[], [activeFeeds]);
  const focusedFeed = selectedUserId ? activeFeeds[selectedUserId] : null;

  return (
    <div className="flex flex-col lg:flex-row gap-6 h-full animate-in fade-in duration-500 relative">
      <input type="file" ref={restoreInputRef} className="hidden" accept=".json" onChange={restoreJSON} />

      {/* Control Sidebar */}
      <div className={`w-full lg:w-80 flex flex-col bg-slate-900 border border-slate-800 rounded-[32px] overflow-hidden shrink-0 shadow-2xl ${selectedUserId && !isFullScreen ? 'hidden lg:flex' : 'flex'}`}>
        <div className="p-4 border-b border-slate-800 space-y-3">
          <div className="flex gap-1 p-1 bg-slate-950 rounded-xl border border-slate-800">
             {['surveillance', 'members', 'communications', 'system'].map((t: any) => (
               <button key={t} onClick={() => setActiveTab(t as any)} className={`flex-1 py-1.5 text-[8px] font-black uppercase tracking-widest rounded-lg transition-all ${activeTab === t ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:text-slate-300'}`}>{t}</button>
             ))}
          </div>
          <input type="text" placeholder="Search..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-[10px] text-white outline-none focus:border-indigo-500" />
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2 scrollbar-none">
          {activeTab === 'surveillance' ? (
            <div className="space-y-3">
              <button 
                onClick={toggleMasterBroadcast}
                className={`w-full py-3 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all ${isMasterBroadcastOn ? 'bg-red-600/20 border-red-500 text-red-500 animate-pulse' : 'bg-slate-950/40 border-slate-800 text-slate-500 hover:border-slate-600'}`}
              >
                <p className="text-[10px] font-black uppercase tracking-widest">{isMasterBroadcastOn ? 'Neural Broadcast Active' : 'Activate Master Monitor'}</p>
                <p className="text-[7px] font-bold uppercase opacity-50">{isMasterBroadcastOn ? 'All Nodes Transmitting' : 'Idle Mode'}</p>
              </button>

              <div className="h-px bg-slate-800 my-2"></div>

              {activeFeedList.length > 0 ? (
                activeFeedList.filter(f => f.userId !== user?.id).map(feed => (
                  <button key={feed.userId} onClick={() => setSelectedUserId(feed.userId)} className={`w-full p-2.5 rounded-2xl border flex items-center gap-3 transition-all ${selectedUserId === feed.userId ? 'bg-indigo-600/20 border-indigo-500' : 'bg-slate-950/40 border-slate-800'}`}>
                    <div className="w-8 h-8 rounded-lg bg-slate-800 overflow-hidden shrink-0">
                      {feed.frame && <img src={feed.frame} className="w-full h-full object-cover transition-opacity duration-300" />}
                    </div>
                    <div className="text-left truncate">
                      <p className="text-[10px] font-bold text-slate-200 truncate">{feed.email}</p>
                      <p className="text-[7px] font-black uppercase text-emerald-500 flex items-center gap-1">
                        <span className="w-1 h-1 bg-emerald-500 rounded-full animate-ping"></span>
                        Live Stream
                      </p>
                    </div>
                  </button>
                ))
              ) : <p className="text-center py-10 text-[9px] font-black text-slate-700 uppercase opacity-30">No Feeds Detected</p>}
            </div>
          ) : activeTab === 'members' ? (
            filteredProfiles.map(p => (
              <div key={p.id} className="p-3 bg-slate-950/40 border border-slate-800 rounded-2xl space-y-2 relative">
                 {isActionLoading === p.id && <div className="absolute inset-0 bg-black/60 z-10 flex items-center justify-center rounded-2xl"><div className="w-3 h-3 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></div></div>}
                 <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-md bg-indigo-600/10 flex items-center justify-center text-[9px] font-bold text-indigo-400">{p.email.charAt(0).toUpperCase()}</div>
                    <p className="text-[10px] font-bold text-slate-200 truncate flex-1">{p.email}</p>
                 </div>
                 {p.email !== user?.email && (
                   <div className="flex gap-1">
                      <button onClick={() => startChatWithUser(p)} className="flex-1 py-1.5 bg-indigo-600/10 border border-indigo-500/30 text-indigo-400 rounded-md text-[7px] font-black uppercase">Chat</button>
                      <button onClick={() => handleUpdateStatus(p.id, p.status === 'approved' ? 'pending' : 'approved')} className="flex-1 py-1.5 bg-slate-800 border border-slate-700 text-slate-400 rounded-md text-[7px] font-black uppercase">{p.status === 'approved' ? 'Revoke' : 'Approve'}</button>
                      <button onClick={() => handleDeleteProfile(p.id)} className="px-2 py-1.5 bg-red-600/10 text-red-500 rounded-md"><svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-4v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button>
                   </div>
                 )}
              </div>
            ))
          ) : activeTab === 'communications' ? (
            Object.keys(chatQueues).length > 0 ? (
              Object.keys(chatQueues).map(uid => {
                const msgs = chatQueues[uid];
                const last = msgs[msgs.length - 1];
                return (
                  <button key={uid} onClick={() => setActiveChatUserId(uid)} className={`w-full p-3 rounded-2xl border text-left transition-all ${activeChatUserId === uid ? 'bg-indigo-600/20 border-indigo-500' : 'bg-slate-950/40 border-slate-800'}`}>
                    <div className="flex justify-between items-center mb-1">
                      <p className="text-[9px] font-black text-indigo-400 truncate uppercase">{last.senderEmail || 'User Node'}</p>
                      <p className="text-[7px] text-slate-500">{new Date(last.timestamp).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</p>
                    </div>
                    <p className="text-[10px] text-slate-400 line-clamp-1 italic">"{last.text || 'Photo Shared'}"</p>
                  </button>
                );
              })
            ) : <p className="text-center py-10 text-[9px] font-black text-slate-700 uppercase opacity-30">No Active Chats</p>
          ) : (
            <div className="p-2 space-y-3">
               <div className="p-4 bg-indigo-600/5 border border-indigo-500/10 rounded-2xl space-y-2">
                  <p className="text-[9px] font-black text-indigo-400 uppercase">Data Control</p>
                  <button onClick={downloadCSV} className="w-full py-2.5 bg-slate-800 rounded-xl text-[9px] font-bold text-white uppercase">Download CSV</button>
                  <button onClick={backupJSON} className="w-full py-2.5 bg-slate-800 rounded-xl text-[9px] font-bold text-white uppercase">Backup JSON</button>
                  <button onClick={() => restoreInputRef.current?.click()} className="w-full py-2.5 bg-indigo-600 rounded-xl text-[9px] font-bold text-white uppercase">Restore JSON</button>
               </div>
               <button onClick={refreshProfiles} className="w-full py-3 bg-slate-800 rounded-xl text-[9px] font-black uppercase text-slate-400">Sync Profiles</button>
            </div>
          )}
        </div>
      </div>

      {/* Main Panel */}
      <div className={`flex-1 flex flex-col ${isFullScreen ? 'fixed inset-0 z-[2000] bg-black' : 'relative'} ${(!selectedUserId && !activeChatUserId) ? 'hidden lg:flex' : 'flex'}`}>
         {activeTab === 'communications' && activeChatUserId ? (
           <div className="flex-1 flex flex-col bg-[#0b141a] border border-white/5 rounded-[40px] overflow-hidden">
              <div className="p-4 border-b border-white/5 flex justify-between items-center bg-[#202c33]/80">
                 <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-white font-bold text-xs">{activeChatUserId.slice(0, 1).toUpperCase()}</div>
                    <h2 className="text-[11px] font-black text-white uppercase">User: {chatQueues[activeChatUserId]?.[0]?.senderEmail || activeChatUserId.slice(0, 8)}</h2>
                 </div>
                 <button onClick={() => setActiveChatUserId(null)} className="p-2 bg-white/5 rounded-lg text-slate-400"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth={2.5} d="M6 18L18 6M6 6l12 12"/></svg></button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-2 scrollbar-none">
                 {chatQueues[activeChatUserId]?.map(m => {
                   const isMe = m.senderId === user?.id;
                   return (
                     <div key={m.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'} group flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                        {!isMe && <span className="text-[8px] font-black text-slate-500 uppercase mb-0.5 ml-2 tracking-widest">{m.senderEmail?.split('@')[0]}</span>}
                        <div className={`relative max-w-[85%] px-3 py-1.5 rounded-xl shadow-sm ${isMe ? 'bg-[#005c4b] text-white rounded-tr-none' : 'bg-[#202c33] text-slate-100 rounded-tl-none border border-white/5'}`}>
                           {m.imageUrl && <div className="mb-1 max-w-[200px] rounded-lg overflow-hidden border border-white/5"><img src={m.imageUrl} className="w-full h-auto" /></div>}
                           <p className="text-[12px] leading-snug whitespace-pre-wrap">{m.text}</p>
                           <div className="flex items-center justify-end gap-2 mt-0.5 opacity-40">
                             <button onClick={() => handleDeleteChatMessage(m.id)} className="opacity-0 group-hover:opacity-100 transition-opacity"><svg className="w-2.5 h-2.5 hover:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-4v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button>
                             <p className="text-[7px] font-bold uppercase">{new Date(m.timestamp).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</p>
                           </div>
                        </div>
                     </div>
                   );
                 })}
                 <div ref={chatEndRef} />
              </div>
              <div className="p-3 bg-[#111b21] border-t border-white/5 flex flex-col gap-2">
                 <div className="flex items-center gap-2">
                    <input type="file" ref={chatFileInputRef} onChange={(e) => { const f = e.target.files?.[0]; if(f){const r=new FileReader(); r.onload=(ev)=>setSelectedImage(ev.target?.result as string); r.readAsDataURL(f);}}} accept="image/*" className="hidden" />
                    <button onClick={() => chatFileInputRef.current?.click()} className="p-2 text-slate-400 hover:text-white"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"/></svg></button>
                    <input type="text" value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && sendAdminReply()} placeholder="Reply..." className="flex-1 bg-[#2a3942] rounded-xl px-4 py-1.5 text-[12px] text-white outline-none focus:ring-0" />
                    <button onClick={sendAdminReply} disabled={isSending} className="text-indigo-500 p-2"><svg className="w-6 h-6 rotate-45" fill="currentColor" viewBox="0 0 24 24"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg></button>
                 </div>
              </div>
           </div>
         ) : focusedFeed ? (
           <div className={`flex-1 flex flex-col bg-black relative overflow-hidden ${isFullScreen ? '' : 'rounded-[40px] border border-slate-800 shadow-2xl'}`}>
              <div className="absolute top-6 right-6 z-50 flex flex-col gap-2">
                 <button onClick={() => setIsFullScreen(!isFullScreen)} className="p-3 bg-black/60 rounded-xl text-white border border-white/10 backdrop-blur-md transition-all active:scale-90"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth={2.5} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"/></svg></button>
                 <button onClick={handleSwitchCamera} title="Switch Camera" className="p-3 bg-indigo-600/60 rounded-xl text-white border border-indigo-500/30 backdrop-blur-md active:scale-90"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth={2.5} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg></button>
                 <button onClick={toggleMic} title="Toggle Mic Monitor" className={`p-3 rounded-xl border backdrop-blur-md active:scale-90 transition-all ${isMicEnabled ? 'bg-emerald-600 text-white border-emerald-500' : 'bg-slate-800/60 text-slate-400 border-white/10'}`}><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth={2.5} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 016 0v6a3 3 0 01-3 3z"/></svg></button>
                 <button onClick={handleTakeSnapshot} title="Capture HQ Snapshot" className="p-3 bg-emerald-600/60 rounded-xl text-white border border-emerald-500/30 backdrop-blur-md active:scale-90"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth={2.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/><path strokeWidth={2.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/></svg></button>
                 <button onClick={handleDeselectTarget} className="p-3 bg-red-600/40 rounded-xl text-white backdrop-blur-md active:scale-90"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth={3} d="M6 18L18 6M6 6l12 12"/></svg></button>
              </div>
              
              <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-50 w-64 px-4 py-3 bg-black/60 backdrop-blur-xl rounded-[24px] border border-white/10 flex items-center gap-4">
                 <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707-.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"/></svg>
                 <input type="range" min="0.5" max="3" step="0.1" value={brightness} onChange={(e) => setBrightness(parseFloat(e.target.value))} className="flex-1 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500" />
                 <span className="text-[9px] font-black text-white w-6">EXP</span>
              </div>

              <div className="flex-1 flex items-center justify-center p-4">
                 <div className={`relative aspect-[9/16] h-full ${isFullScreen ? 'w-full' : 'max-h-[82vh] bg-slate-950 rounded-[24px] overflow-hidden'}`}>
                   {focusedFeed.frame ? (
                     <img 
                       src={focusedFeed.frame} 
                       className="w-full h-full object-cover transition-opacity duration-150" 
                       style={{ 
                         filter: `brightness(${brightness})`, 
                         transition: 'opacity 0.08s linear' 
                       }} 
                     />
                   ) : (
                     <div className="w-full h-full flex flex-col items-center justify-center gap-4 text-slate-800 uppercase">
                       <div className="w-8 h-8 border-2 border-slate-800 border-t-slate-600 rounded-full animate-spin"></div>
                       <p className="text-[8px] font-black">Syncing Feed...</p>
                     </div>
                   )}
                   <div className="absolute top-4 left-4 p-2 bg-black/40 backdrop-blur-md rounded-lg border border-white/10">
                      <p className="text-[8px] font-black text-white uppercase truncate max-w-[150px]">{focusedFeed.email}</p>
                   </div>
                 </div>
              </div>
           </div>
         ) : (
           <div className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-slate-800 rounded-[64px] bg-slate-900/10 p-20 text-center">
              <div className="w-24 h-24 rounded-full bg-slate-800/50 flex items-center justify-center mb-6">
                 <svg className="w-12 h-12 text-slate-700" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth={1} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>
              </div>
              <h3 className="text-[12px] font-black tracking-[0.4em] text-slate-600 uppercase italic">NEURAL COMMAND CENTER</h3>
              <p className="text-[9px] text-slate-500 mt-2 uppercase tracking-widest">Select a node from the sidebar to initialize monitoring</p>
           </div>
         )}
      </div>
    </div>
  );
};

export default AdminPanel;
