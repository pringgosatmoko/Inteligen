
import React, { useState, useContext, useEffect, useRef } from 'react';
import { aiService } from '../services/gemini';
import { GeneratedImage, VISUAL_STYLES, CAMERA_ANGLES, ReferenceImage } from '../types';
import { ConfigContext } from '../App';

const ImageLab: React.FC = () => {
  const { config } = useContext(ConfigContext);
  const [prompt, setPrompt] = useState('');
  const [selectedStyle, setSelectedStyle] = useState('none');
  const [selectedAngle, setSelectedAngle] = useState('none');
  const [references, setReferences] = useState<ReferenceImage[]>([]);
  const [images, setImages] = useState<GeneratedImage[]>(() => {
    const saved = localStorage.getItem('omni-image-gallery');
    return saved ? JSON.parse(saved).map((img: any) => ({ ...img, timestamp: new Date(img.timestamp) })) : [];
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    localStorage.setItem('omni-image-gallery', JSON.stringify(images));
  }, [images]);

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
      
      const url = await aiService.generateImage(fullPrompt, config, { 
        size: '1K', 
        references: references.length > 0 ? references : undefined 
      });

      if (url) {
        setImages(prev => [{ url, prompt, style: style?.label, timestamp: new Date() }, ...prev]);
        setPrompt('');
        setReferences([]);
      }
    } catch (error: any) {
      alert("Error: " + (error.message || "Gagal generate."));
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      <div className="glass p-8 rounded-[40px] border border-slate-800 shadow-2xl relative overflow-hidden">
        <div className="relative z-10 space-y-8">
          <div className="flex justify-between items-start">
            <div>
              <h3 className="text-2xl font-black uppercase tracking-widest italic text-white">Image Forge V2</h3>
              <p className="text-slate-500 text-[10px] font-bold uppercase tracking-[0.2em]">Multi-Reference Mastery Engine</p>
            </div>
            <div className="px-3 py-1 bg-indigo-500/10 border border-indigo-500/20 rounded-full text-[9px] font-black text-indigo-400 uppercase tracking-widest">
              {config.activeModel.split('-')[1].toUpperCase()} PRO
            </div>
          </div>

          <div className="space-y-6">
            {/* References Section */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Reference Nodes (Max 3)</label>
              <div className="flex flex-wrap gap-3">
                {references.map((ref, idx) => (
                  <div key={idx} className="relative w-20 h-20 rounded-2xl overflow-hidden border border-indigo-500/30 group">
                    <img src={ref.data} className="w-full h-full object-cover" />
                    <button onClick={() => removeReference(idx)} className="absolute inset-0 bg-red-600/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth={2.5} d="M6 18L18 6M6 6l12 12"/></svg>
                    </button>
                  </div>
                ))}
                {references.length < 3 && (
                  <button onClick={() => fileInputRef.current?.click()} className="w-20 h-20 rounded-2xl border-2 border-dashed border-slate-800 flex flex-col items-center justify-center text-slate-600 hover:border-indigo-500/50 hover:text-indigo-400 transition-all">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth={2} d="M12 4v16m8-8H4"/></svg>
                    <span className="text-[8px] font-black mt-1">ADD REF</span>
                  </button>
                )}
              </div>
              <input type="file" ref={fileInputRef} onChange={handleFileChange} multiple accept="image/*" className="hidden" />
            </div>

            {/* Prompt & Styles */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 space-y-4">
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe your masterpiece..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-3xl p-6 text-sm focus:border-indigo-500 outline-none h-44 resize-none transition-all shadow-inner"
                />
              </div>
              
              <div className="space-y-6">
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Visual Style</label>
                  <div className="grid grid-cols-2 gap-2">
                    {VISUAL_STYLES.map(s => (
                      <button key={s.id} onClick={() => setSelectedStyle(s.id)} className={`px-3 py-2.5 rounded-xl text-[9px] font-black uppercase border transition-all ${selectedStyle === s.id ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-950 border-slate-800 text-slate-500 hover:border-slate-700'}`}>
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Cinematic Angle</label>
                  <div className="grid grid-cols-2 gap-2">
                    {CAMERA_ANGLES.map(a => (
                      <button key={a.id} onClick={() => setSelectedAngle(a.id)} className={`px-3 py-2.5 rounded-xl text-[9px] font-black uppercase border transition-all ${selectedAngle === a.id ? 'bg-purple-600 border-purple-500 text-white' : 'bg-slate-950 border-slate-800 text-slate-500 hover:border-slate-700'}`}>
                        {a.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={handleGenerate}
              disabled={isGenerating || !prompt.trim()}
              className="w-full py-6 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-[24px] font-black text-xs uppercase tracking-[0.3em] transition-all shadow-2xl shadow-indigo-600/30 active:scale-[0.98] flex items-center justify-center gap-3"
            >
              {isGenerating ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                  SYNTESIZING_IMAGE...
                </>
              ) : 'INITIALIZE FORGE'}
            </button>
          </div>
        </div>
      </div>

      {/* Gallery */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
        {images.map((img, i) => (
          <div key={i} className="group bg-slate-900 border border-slate-800 rounded-[32px] overflow-hidden hover:border-indigo-500/50 transition-all shadow-xl animate-in fade-in zoom-in">
            <div className="aspect-square relative overflow-hidden bg-slate-950">
              <img src={img.url} className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110" />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 p-6 flex items-end opacity-0 group-hover:opacity-100 transition-opacity">
                <a href={img.url} download className="w-full py-3 bg-white text-black rounded-xl text-center text-[10px] font-black uppercase tracking-widest">Download Node</a>
              </div>
            </div>
            <div className="p-6">
              <p className="text-[11px] text-slate-300 line-clamp-2 italic mb-3">"{img.prompt}"</p>
              <div className="flex justify-between items-center text-[9px] font-black text-slate-500 uppercase tracking-widest border-t border-slate-800 pt-4">
                <span className="text-indigo-400">{img.style || 'Custom'}</span>
                <span>{img.timestamp.toLocaleDateString()}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ImageLab;
