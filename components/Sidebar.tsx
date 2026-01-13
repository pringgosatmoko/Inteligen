
import React, { useContext } from 'react';
import { LabType, ProviderType } from '../types';
import { ConfigContext } from '../App';

interface SidebarProps {
  activeLab: LabType;
  onSelect: (lab: LabType) => void;
  apiStatus: 'checking' | 'online' | 'error' | 'none';
  onOpenSelector: () => void;
  currentProvider: ProviderType;
  onLogout: () => void;
  onClose?: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ activeLab, onSelect, apiStatus, onOpenSelector, currentProvider, onLogout, onClose }) => {
  const { role } = useContext(ConfigContext);

  const items = [
    { id: LabType.TEXT, label: 'Omni Chat', icon: 'M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v13a2 2 0 0 1-2 2z' },
    { id: LabType.CREATOR, label: 'Creator Studio', icon: 'M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z' },
    { id: LabType.IMAGE, label: 'Image Forge', icon: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z' },
    { id: LabType.VIDEO, label: 'Cinema Lab', icon: 'M7 4v16M17 4v16M3 8h4m10 0h4M3 12h18M3 16h4m10 0h4M4 20h16a1 1 0 001-1V5a1 1 0 00-1-1H4a1 1 0 00-1 1v14a1 1 0 001 1z' },
    { id: LabType.SEARCH, label: 'Intelligence', icon: 'M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z' },
    { id: LabType.VOICE, label: 'Live Stream', icon: 'M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z M19 10v2a7 7 0 01-14 0v-2 M12 18v4 M8 22h8' },
    { id: LabType.SUPPORT, label: 'Support Hub', icon: 'M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z' },
    { id: LabType.SETTINGS, label: 'Profile Node', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
  ];

  if (role === 'admin') {
    items.push({ id: LabType.ADMIN, label: 'Surveillance', icon: 'M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z' });
  }

  return (
    <aside className="w-64 h-full border-r border-slate-800 bg-slate-900 flex flex-col shrink-0">
      <div className="p-6 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl gemini-gradient flex items-center justify-center text-white shadow-lg">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
          </div>
          <div className="min-w-0">
            <span className="font-bold text-[11px] block tracking-tight leading-tight truncate">SATMOKO</span>
            <span className="text-[8px] text-slate-500 font-black uppercase tracking-widest block truncate">Creative Studio AI</span>
          </div>
        </div>
        {onClose && (
          <button onClick={onClose} className="p-2 hover:bg-slate-800 rounded-lg lg:hidden text-slate-500">
             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        )}
      </div>
      
      <nav className="flex-1 py-4 flex flex-col gap-1 px-3 overflow-y-auto scrollbar-none">
        {items.map((item) => (
          <button
            key={item.id}
            onClick={() => { onSelect(item.id); if(onClose) onClose(); }}
            className={`flex items-center gap-4 px-4 py-3.5 rounded-2xl transition-all group ${
              activeLab === item.id 
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' 
                : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
            }`}
          >
            <svg className={`w-5 h-5 shrink-0 transition-transform group-hover:scale-110`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
            </svg>
            <span className="font-bold text-xs uppercase tracking-widest truncate">{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="p-4 border-t border-slate-800 space-y-2">
        {role === 'admin' && (
          <button 
            onClick={onOpenSelector}
            className="w-full flex items-center gap-3 p-3 bg-slate-800/50 hover:bg-slate-800 border border-slate-700/50 rounded-2xl transition-all group"
          >
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center text-indigo-400 group-hover:bg-indigo-500 group-hover:text-white transition-colors">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            </div>
            <div className="text-left min-w-0">
              <p className="text-[9px] font-black text-slate-500 uppercase tracking-tighter">CLOUD_CONFIG</p>
              <p className="text-[10px] text-slate-300 font-bold uppercase truncate">{currentProvider.split('-')[0]}</p>
            </div>
          </button>
        )}

        <button 
          onClick={onLogout}
          className="w-full flex items-center gap-3 p-3 hover:bg-red-500/10 rounded-2xl transition-all group text-slate-500 hover:text-red-400"
        >
          <div className="w-8 h-8 rounded-lg flex items-center justify-center">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
          </div>
          <span className="text-[10px] font-black uppercase tracking-widest">Sign Out</span>
        </button>
        
        <div className="pt-2 text-center border-t border-slate-800">
          <p className="text-[8px] font-black text-slate-600 uppercase tracking-widest">© Copyright by Satmoko</p>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
