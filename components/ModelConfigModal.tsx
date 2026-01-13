
import React, { useState, useEffect } from 'react';
import { ModelConfig, ProviderType } from '../types';

interface ModelConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (config: ModelConfig) => void;
  currentConfig: ModelConfig;
}

const ModelConfigModal: React.FC<ModelConfigModalProps> = ({ isOpen, onClose, onSave, currentConfig }) => {
  const [config, setConfig] = useState<ModelConfig>(currentConfig);

  useEffect(() => {
    setConfig(currentConfig);
  }, [currentConfig, isOpen]);

  if (!isOpen) return null;

  const providers: { id: ProviderType; name: string }[] = [
    { id: 'gemini-native', name: 'Gemini (Direct)' },
    { id: 'openai', name: 'OpenAI' },
    { id: 'deepseek', name: 'DeepSeek' },
    { id: 'grok', name: 'xAI Grok' },
    { id: 'openai-compatible', name: 'Custom (OpenAI Format)' },
  ];

  const handleSave = () => {
    onSave(config);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center p-2 sm:p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose}></div>
      
      {/* Modal Container: Flex-col to allow internal scrolling */}
      <div className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-[32px] shadow-2xl overflow-hidden animate-in zoom-in duration-300 flex flex-col max-h-[90vh]">
        
        {/* Fixed Header */}
        <div className="p-6 sm:p-8 border-b border-slate-800 flex justify-between items-center shrink-0">
          <div>
            <h3 className="text-lg sm:text-xl font-black uppercase tracking-widest text-white italic">Cloud Intelligence</h3>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Global Configuration Engine</p>
          </div>
          <button onClick={onClose} className="p-2 -mr-2 text-slate-500 hover:text-white transition-colors">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-8 scroll-container">
          {/* Provider Selection */}
          <div>
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3 px-1">Provider Engine</label>
            <div className="grid grid-cols-2 gap-2">
              {providers.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setConfig({ ...config, provider: p.id })}
                  className={`px-4 py-3 rounded-xl text-[10px] font-bold uppercase transition-all border ${
                    config.provider === p.id 
                      ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-600/20' 
                      : 'bg-slate-950 border-slate-800 text-slate-500 hover:border-slate-700'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          {/* Model ID & API Key */}
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4">
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 px-1">Model ID</label>
                <input 
                  type="text" 
                  value={config.activeModel}
                  onChange={(e) => setConfig({ ...config, activeModel: e.target.value })}
                  placeholder="gemini-3-pro-preview"
                  className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-5 py-3.5 text-xs text-white focus:border-indigo-500 outline-none transition-all"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 px-1">Private API Key</label>
                <input 
                  type="password" 
                  value={config.apiKey || ''}
                  onChange={(e) => setConfig({ ...config, apiKey: e.target.value })}
                  placeholder="Paste your key here..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-5 py-3.5 text-xs text-white focus:border-indigo-500 outline-none transition-all"
                />
              </div>
            </div>

            {config.provider !== 'gemini-native' && (
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 px-1">Base URL Endpoint</label>
                <input 
                  type="text" 
                  value={config.endpoint || ''}
                  onChange={(e) => setConfig({ ...config, endpoint: e.target.value })}
                  placeholder="https://api.openai.com/v1"
                  className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-5 py-3.5 text-xs text-white focus:border-indigo-500 outline-none transition-all"
                />
              </div>
            )}

            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 px-1">CORS Traffic Proxy</label>
              <input 
                type="text" 
                value={config.proxyUrl || ''}
                onChange={(e) => setConfig({ ...config, proxyUrl: e.target.value })}
                placeholder="https://proxy.workers.dev"
                className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-5 py-3.5 text-xs text-white focus:border-indigo-500 outline-none transition-all"
              />
              <p className="text-[9px] text-slate-600 mt-2 leading-relaxed px-1 italic">Optional: Proxy untuk bypass CORS pada provider pihak ketiga.</p>
            </div>

            {config.provider === 'gemini-native' && (
              <div className="p-4 bg-indigo-500/5 border border-indigo-500/10 rounded-2xl">
                 <p className="text-[9px] text-indigo-400 font-bold uppercase tracking-widest mb-1">Billing Note</p>
                 <p className="text-[9px] text-slate-500 leading-relaxed mb-3">Model Pro (Veo/Image 2K/4K) membutuhkan API Key dari project GCP dengan status Billing aktif.</p>
                 <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noreferrer" className="text-[9px] font-black text-indigo-500 hover:underline">CEK STATUS BILLING →</a>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Fixed Footer */}
        <div className="p-6 sm:p-8 bg-slate-900 border-t border-slate-800 flex gap-3 shrink-0">
          <button 
            onClick={onClose}
            className="flex-1 py-4 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-2xl font-bold uppercase text-[10px] tracking-widest transition-all"
          >
            Discard
          </button>
          <button 
            onClick={handleSave}
            className="flex-1 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-bold uppercase text-[10px] tracking-widest shadow-xl shadow-indigo-600/20 transition-all active:scale-95"
          >
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
};

export default ModelConfigModal;
