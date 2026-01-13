
import React, { useState, useEffect, useRef } from 'react';
import { aiService } from '../services/gemini';
import { GeneratedVideo, VISUAL_STYLES, CAMERA_ANGLES, ReferenceImage } from '../types';

const VideoLab: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [selectedStyle, setSelectedStyle] = useState('none');
  const [selectedAngle, setSelectedAngle] = useState('none');
  const [references, setReferences] = useState<ReferenceImage[]>([]);
  const [resolution, setResolution] = useState<'720p' | '1080p'>('720p');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [videos, setVideos] = useState<GeneratedVideo[]>(() => {
    const saved = localStorage.getItem('omni-video-gallery');
    return saved ? JSON.parse(saved).map((v: any) => ({ ...v, timestamp: new Date(v.timestamp) })) : [];
  });

  const loadingMessages = [
    "Compiling cinematic nodes...",
    "Injecting style algorithms...",
    "Veo 3.1 rendering neural masterpiece...",
    "Perfecting lighting and physics...",
    "Finalizing visual consistency..."
  ];

  useEffect(() => {
    let interval: any;
    if (isGenerating) {
      let i = 0;
      setStatusMessage(loadingMessages[0]);
      interval = setInterval(() => {
        i = (i + 1) % loadingMessages.length;
        setStatusMessage(loadingMessages[i]);
      }, 12000);
    }
    return () => clearInterval(interval);
  }, [isGenerating]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    // Explicitly cast to File[] to ensure TS recognizes properties like 'type'
    (Array.from(files) as File[]).slice(0, 3 - references.length).forEach(file => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        setReferences(prev => [...prev, { data: ev.target?.result as string, mimeType: file.type }]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeReference = (index: number) => {
    setReferences(prev => prev.filter((_, i) => i !== index));
  };

  const handleGenerate = async () => {
    if (!prompt.trim() || isGenerating) return;
    setIsGenerating(true);
    try {
      const style = VISUAL_STYLES.find(s => s.id === selectedStyle);
      const angle = CAMERA_ANGLES.find(a => a.id === selectedAngle);
      
      const fullPrompt = `${prompt}. ${style?.prompt || ''} ${angle?.prompt || ''}`;
      
      const url = await aiService.generateVideo(fullPrompt, resolution, aspectRatio, undefined, references.length > 0 ? references : undefined);
      const newVideo = { url, prompt, resolution, style: style?.label, timestamp: new Date() };
      const updated = [newVideo, ...videos];
      setVideos(updated);
      localStorage.setItem('omni-video-gallery', JSON.stringify(updated));
      setPrompt('');
      setReferences([]);
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      <div className="bg-slate-900 border border-slate-800 p-8 rounded-[40px] shadow-2xl relative overflow-hidden">
        <div className="relative z-10 space-y-8">
           <div className="flex justify-between items-start">
            <div>
              <h3 className="text-2xl font-black uppercase tracking-widest italic text-white">Cinema Lab Pro</h3>
              <p className="text-slate-500 text-[10px] font-bold uppercase tracking-[0.2em]">Veo 3.1 Visual Consistency Unit</p>
            </div>
          </div>

          <div className="space-y-6">
            {/* Reference Images for Video */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Target References (Style/Character Nodes)</label>
              <div className="flex flex-wrap gap-3">
                {references.map((ref, idx) => (
                  <div key={idx} className="relative w-20 h-20 rounded-2xl overflow-hidden border border-emerald-500/30">
                    <img src={ref.data} className="w-full h-full object-cover" />
                    <button onClick={() => removeReference(idx)} className="absolute top-1 right-1 bg-black/60 rounded-lg p-1 text-white hover:text-red-400">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth={3} d="M6 18L18 6M6 6l12 12"/></svg>
                    </button>
                  </div>
                ))}
                {references.length < 3 && (
                  <button onClick={() => fileInputRef.current?.click()} className="w-20 h-20 rounded-2xl border-2 border-dashed border-slate-800 flex flex-col items-center justify-center text-slate-600 hover:border-emerald-500/50 hover:text-emerald-400 transition-all">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth={2} d="M12 4v16m8-8H4"/></svg>
                    <span className="text-[8px] font-black mt-1 uppercase">Ref Node</span>
                  </button>
                )}
              </div>
              <input type="file" ref={fileInputRef} onChange={handleFileChange} multiple accept="image/*" className="hidden" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="space-y-4">
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe your scene (e.g., 'Cyberpunk samurai in heavy rain')..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-3xl p-6 text-sm focus:border-indigo-500 outline-none h-40 resize-none transition-all shadow-inner"
                />
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 px-1">Style Preset</label>
                    <select value={selectedStyle} onChange={(e) => setSelectedStyle(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-[10px] font-bold text-slate-300 outline-none">
                      {VISUAL_STYLES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 px-1">Camera Angle</label>
                    <select value={selectedAngle} onChange={(e) => setSelectedAngle(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-[10px] font-bold text-slate-300 outline-none">
                      {CAMERA_ANGLES.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              <div className="bg-slate-950 rounded-[32px] border border-slate-800 flex items-center justify-center p-8 text-center relative overflow-hidden group">
                {isGenerating ? (
                  <div className="space-y-6 relative z-10">
                    <div className="w-16 h-16 border-4 border-indigo-500/10 border-t-indigo-500 rounded-full animate-spin mx-auto"></div>
                    <div>
                      <p className="text-white text-xs font-black uppercase tracking-widest animate-pulse">{statusMessage}</p>
                      <p className="text-[9px] text-slate-600 mt-2 italic">ETA: 60-120 seconds</p>
                    </div>
                  </div>
                ) : (
                  <div className="opacity-20 flex flex-col items-center">
                    <svg className="w-16 h-16 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /></svg>
                    <p className="text-[10px] font-black uppercase tracking-widest">Preview Manifest</p>
                  </div>
                )}
              </div>
            </div>

            <button
              onClick={handleGenerate}
              disabled={isGenerating || !prompt.trim()}
              className={`w-full py-6 rounded-[24px] font-black text-xs uppercase tracking-[0.3em] transition-all shadow-2xl flex items-center justify-center gap-3 ${
                isGenerating ? 'bg-slate-800 text-slate-600' : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/30 active:scale-95'
              }`}
            >
              {isGenerating ? 'RENDER_IN_PROGRESS...' : 'RENDER_VEO_MASTERPIECE'}
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {videos.map((vid, i) => (
          <div key={i} className="bg-slate-900 border border-slate-800 rounded-[32px] overflow-hidden group shadow-xl">
            <video src={vid.url} controls className="w-full aspect-video bg-black" />
            <div className="p-6">
              <p className="text-[11px] text-slate-300 font-bold mb-3 line-clamp-2">"{vid.prompt}"</p>
              <div className="flex justify-between items-center text-[9px] font-black text-slate-500 uppercase tracking-widest border-t border-slate-800 pt-4">
                <span className="bg-indigo-500/10 text-indigo-400 px-3 py-1 rounded-lg border border-indigo-500/20">{vid.style || 'RAW'}</span>
                <span>{vid.timestamp.toLocaleDateString()}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default VideoLab;
