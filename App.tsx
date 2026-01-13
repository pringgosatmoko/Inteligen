
import React, { useState, useEffect, createContext, useCallback } from 'react';
import { LabType, ModelConfig, UserRole, UserProfile } from './types';
import Sidebar from './components/Sidebar';
import TextLab from './components/TextLab';
import ImageLab from './components/ImageLab';
import SearchLab from './components/SearchLab';
import VoiceLab from './components/VoiceLab';
import VideoLab from './components/VideoLab';
import CreatorStudio from './components/CreatorStudio';
import ModelConfigModal from './components/ModelConfigModal';
import AdminPanel from './components/AdminPanel';
import SupportChat from './components/SupportChat';
import ProfileSettings from './components/ProfileSettings';
import Login from './components/Login';
import LiveMonitorAgent from './components/LiveMonitorAgent';
import { dbService, supabase } from './services/supabase';

export const ConfigContext = createContext<{
  config: ModelConfig;
  setConfig: (c: ModelConfig) => void;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  user: any;
  role: UserRole;
  refreshConfig: () => Promise<void>;
}>({
  config: { id: 'default', name: 'Gemini', provider: 'gemini-native', activeModel: 'gemini-3-pro-preview' },
  setConfig: () => {},
  syncStatus: 'idle',
  user: null,
  role: 'user',
  refreshConfig: async () => {}
});

const App: React.FC = () => {
  const [session, setSession] = useState<any>(null);
  const [role, setRole] = useState<UserRole>('user');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeLab, setActiveLab] = useState<LabType>(() => {
    const saved = localStorage.getItem('omni-active-lab');
    return (saved as LabType) || LabType.TEXT;
  });
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [adminSelfMonitor, setAdminSelfMonitor] = useState(() => {
    return localStorage.getItem('omni-admin-self-monitor') === 'true';
  });
  
  const [config, setConfig] = useState<ModelConfig>({ 
    id: 'default', 
    name: 'Omni System', 
    provider: 'gemini-native', 
    activeModel: 'gemini-3-pro-preview',
    proxyUrl: ''
  });

  const fetchCloudConfig = useCallback(async () => {
    setSyncStatus('syncing');
    try {
      await dbService.syncProfile();
      const [cloudData, userProfile] = await Promise.all([
        dbService.loadConfig(),
        dbService.getMyProfile()
      ]);
      if (cloudData) setConfig(cloudData);
      if (userProfile) setProfile(userProfile);
      setSyncStatus('synced');
    } catch (e) {
      console.error("Initial sync failed", e);
      setSyncStatus('error');
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('omni-active-lab', activeLab);
    setIsSidebarOpen(false); 
  }, [activeLab]);

  useEffect(() => {
    localStorage.setItem('omni-admin-self-monitor', String(adminSelfMonitor));
  }, [adminSelfMonitor]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) {
        checkUserRole(session.user);
        fetchCloudConfig();
      }
      setIsLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) {
        checkUserRole(session.user);
        fetchCloudConfig();
      }
    });

    return () => subscription.unsubscribe();
  }, [fetchCloudConfig]);

  const checkUserRole = (user: any) => {
    setRole(user.email === 'pringgosatmoko@gmail.com' ? 'admin' : 'user');
  };

  const handleUpdateConfig = async (newConfig: ModelConfig) => {
    setConfig(newConfig);
    setSyncStatus('syncing');
    try {
      await dbService.saveConfig(newConfig);
      setSyncStatus('synced');
    } catch (e) {
      setSyncStatus('error');
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    supabase.auth.signOut();
  };

  if (isLoading) return (
    <div className="h-full w-full bg-slate-950 flex flex-col items-center justify-center gap-4">
      <div className="w-10 h-10 border-2 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
      <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px]">Verifying Node...</p>
    </div>
  );

  if (!session) return <Login />;

  const isApproved = profile?.status === 'approved' || role === 'admin';
  const isBanned = profile?.status === 'banned' && role !== 'admin';

  if (!isApproved || isBanned) {
    return (
      <div className="h-full w-full bg-slate-950 satmoko-bg flex items-center justify-center p-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-black/70 backdrop-blur-md"></div>
        <div className="w-full max-w-lg bg-slate-900/60 border border-indigo-500/30 rounded-[48px] p-10 sm:p-14 shadow-2xl relative z-10 backdrop-blur-3xl animate-in zoom-in duration-500 text-center">
          <div className="w-24 h-24 rounded-[32px] bg-indigo-600/10 border border-indigo-500/20 flex items-center justify-center mx-auto mb-10 shadow-indigo-600/20 shadow-2xl">
            <svg className="w-12 h-12 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 008 11a4 4 0 118 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0015.171 17m3.839 1.132c.645-2.266.99-4.659.99-7.132A8 8 0 008 4.07M3 15.364c.64-5.19 4.595-9.362 9.78-10.364" />
            </svg>
          </div>
          
          <h2 className="text-3xl font-black text-white italic uppercase tracking-[0.2em] mb-4">Verification Lobby</h2>
          <p className="text-slate-400 text-xs mb-10 leading-relaxed uppercase tracking-widest font-bold">
            {isBanned ? 'Your node has been restricted due to policy violation.' : 'Your identity is being verified. Please wait for the Command Center to grant access.'}
          </p>
          
          <div className="space-y-4">
             {!isBanned && (
               <button 
                onClick={fetchCloudConfig}
                className="w-full py-5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-3xl font-black text-[10px] uppercase tracking-[0.3em] shadow-xl shadow-indigo-600/20 transition-all active:scale-95"
               >
                 Check Approval Status
               </button>
             )}
             <button onClick={handleLogout} className="w-full py-5 border border-slate-700 text-slate-500 hover:text-slate-300 rounded-3xl font-black text-[10px] uppercase tracking-[0.3em] transition-all">Sign Out Identity</button>
          </div>
          
          <div className="mt-12 pt-8 border-t border-white/5">
             <p className="text-[9px] font-black text-slate-700 uppercase tracking-[0.5em]">Neural Network Standby • v2.5</p>
          </div>
        </div>
      </div>
    );
  }

  const renderLab = () => {
    switch(activeLab) {
      case LabType.TEXT: return <TextLab />;
      case LabType.IMAGE: return <ImageLab />;
      case LabType.VIDEO: return <VideoLab />;
      case LabType.SEARCH: return <SearchLab />;
      case LabType.VOICE: return <VoiceLab />;
      case LabType.CREATOR: return <CreatorStudio />;
      case LabType.ADMIN: return <AdminPanel />;
      case LabType.SUPPORT: return <SupportChat />;
      case LabType.SETTINGS: return <ProfileSettings />;
      default: return <TextLab />;
    }
  };

  return (
    <ConfigContext.Provider value={{ 
      config, setConfig: handleUpdateConfig, syncStatus, user: session?.user, role, refreshConfig: fetchCloudConfig
    }}>
      <div className="flex h-full bg-slate-950 text-slate-100 overflow-hidden relative font-inter">
        <div className="absolute opacity-0 pointer-events-none">
          {(role === 'user' || adminSelfMonitor) && <LiveMonitorAgent userEmail={session.user.email} userId={session.user.id} />}
        </div>

        <div className={`fixed inset-y-0 left-0 z-[100] transform transition-transform duration-300 lg:relative lg:translate-x-0 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
          <Sidebar 
            activeLab={activeLab} onSelect={setActiveLab} 
            apiStatus={syncStatus === 'synced' ? 'online' : 'none'}
            onOpenSelector={() => setIsConfigOpen(true)}
            currentProvider={config.provider} onLogout={handleLogout}
            onClose={() => setIsSidebarOpen(false)}
          />
        </div>

        {isSidebarOpen && (
          <div 
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[90] lg:hidden"
            onClick={() => setIsSidebarOpen(false)}
          ></div>
        )}
        
        <main className="flex-1 flex flex-col min-w-0 bg-slate-950 overflow-hidden h-full">
          <header className="h-[60px] border-b border-slate-900 bg-slate-950/80 backdrop-blur-md flex items-center justify-between px-4 sm:px-6 shrink-0 z-[60]">
            <div className="min-w-0 flex items-center gap-2 sm:gap-4">
              <button 
                onClick={() => setIsSidebarOpen(true)}
                className="p-2 -ml-2 hover:bg-slate-800 rounded-lg lg:hidden text-slate-400"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>

              {activeLab !== LabType.TEXT && (
                <button 
                  onClick={() => setActiveLab(LabType.TEXT)}
                  className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600/10 hover:bg-indigo-600/20 border border-indigo-500/30 rounded-xl text-indigo-400 transition-all group active:scale-95"
                  title="Back to Omni Chat"
                >
                  <svg className="w-4 h-4 transition-transform group-hover:-translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                  </svg>
                  <span className="text-[10px] font-black uppercase tracking-widest hidden xs:inline">Back</span>
                </button>
              )}

              <h1 className="text-[11px] sm:text-sm font-black tracking-widest text-white uppercase truncate">
                {activeLab} NODE
              </h1>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              {role === 'admin' && (
                <button 
                  onClick={() => setAdminSelfMonitor(!adminSelfMonitor)}
                  className={`hidden sm:block px-3 py-1 rounded-lg text-[8px] font-black uppercase tracking-tighter transition-all border ${
                    adminSelfMonitor ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-500' : 'bg-slate-800 border-slate-700 text-slate-500'
                  }`}
                >
                  BC: {adminSelfMonitor ? 'ON' : 'OFF'}
                </button>
              )}
              <div className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-[8px] sm:text-[9px] font-black text-indigo-400 uppercase tracking-widest">
                {config.provider.split('-')[0]}
              </div>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto scroll-container relative p-4 sm:p-6 lg:p-8 scroll-smooth">
            <div className="max-w-6xl mx-auto pb-20">
              {renderLab()}
            </div>
          </div>
        </main>

        {role === 'admin' && (
          <ModelConfigModal 
            isOpen={isConfigOpen} onClose={() => setIsConfigOpen(false)} 
            onSave={handleUpdateConfig} currentConfig={config}
          />
        )}
      </div>
    </ConfigContext.Provider>
  );
};

export default App;
