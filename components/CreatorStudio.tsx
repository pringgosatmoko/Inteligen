
import React, { useState, useEffect, useContext } from 'react';
import { aiService } from '../services/gemini';
import { CreatorProject, VISUAL_STYLES } from '../types';
import { ConfigContext } from '../App';

const CreatorStudio: React.FC = () => {
  const { config } = useContext(ConfigContext);
  const [projects, setProjects] = useState<CreatorProject[]>(() => {
    const saved = localStorage.getItem('omni-creator-projects');
    return saved ? JSON.parse(saved).map((p: any) => ({ ...p, timestamp: new Date(p.timestamp) })) : [];
  });
  const [topic, setTopic] = useState('');
  const [platform, setPlatform] = useState<'tiktok' | 'youtube'>('tiktok');
  const [selectedStyle, setSelectedStyle] = useState('none');
  const [isGenerating, setIsGenerating] = useState(false);
  const [currentStep, setCurrentStep] = useState<'idle' | 'scripting' | 'rendering' | 'finishing'>('idle');

  useEffect(() => {
    localStorage.setItem('omni-creator-projects', JSON.stringify(projects));
  }, [projects]);

  const startNewProject = async () => {
    if (!topic.trim() || isGenerating) return;
    setIsGenerating(true);
    setCurrentStep('scripting');
    try {
      const scriptPrompt = `Generate a viral ${platform} video script about "${topic}". Must include hook, body, and CTA. Maximum 30 seconds reading time. Provide script text ONLY.`;
      const script = await aiService.generateText(scriptPrompt, "You are a world-class viral content scriptwriter.", config);
      const newProject: CreatorProject = {
        id: Math.random().toString(36).substr(2, 9),
        topic,
        script: script || '',
        platform,
        style: selectedStyle,
        status: 'scripted',
        timestamp: new Date()
      };
      setProjects([newProject, ...projects]);
      setTopic('');
      setCurrentStep('idle');
    } catch (err: any) { alert("Script Error: " + err.message); }
    finally { setIsGenerating(false); }
  };

  const renderProject = async (projectId: string) => {
    const project = projects.find(p => p.id === projectId);
    if (!project || isGenerating) return;
    setIsGenerating(true);
    setCurrentStep('rendering');
    try {
      const style = VISUAL_STYLES.find(s => s.id === project.style);
      const videoPrompt = `Cinematic video for: ${project.script}. ${style?.prompt || ''} Professional social media quality.`;
      const res = project.platform === 'tiktok' ? '9:16' : '16:9';
      
      const [videoUrl, audioUrl] = await Promise.all([
        aiService.generateVideo(videoPrompt, '720p', res as any),
        aiService.generateSpeech(project.script)
      ]);

      const updatedProjects = projects.map(p => 
        p.id === projectId ? { ...p, videoUrl, audioUrl, status: 'completed' } : p
      );
      setProjects(updatedProjects as any);
    } catch (err: any) { alert("Render Error: " + err.message); }
    finally { setIsGenerating(false); setCurrentStep('idle'); }
  };

  const deleteProject = (id: string) => {
    if (confirm('Erase this production?')) setProjects(projects.filter(p => p.id !== id));
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-700 pb-20">
      <div className="bg-slate-900 border border-slate-800 p-8 rounded-[40px] shadow-2xl relative overflow-hidden">
        <div className="relative z-10 space-y-8">
          <div>
            <h2 className="text-3xl font-black uppercase tracking-widest italic text-white">Creator Studio V2</h2>
            <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em]">End-to-End Automated Content Factory</p>
          </div>
          
          <div className="space-y-6">
            <input 
              type="text" value={topic} onChange={(e) => setTopic(e.target.value)}
              placeholder="What is your viral topic today? (e.g., 'Life on Mars')"
              className="w-full bg-slate-950 border border-slate-700 rounded-3xl px-8 py-5 text-sm focus:border-indigo-500 outline-none transition-all shadow-inner"
            />
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
               <div className="space-y-3">
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest px-1">Target Platform</label>
                  <div className="flex gap-3">
                    <button onClick={() => setPlatform('tiktok')} className={`flex-1 py-4 rounded-2xl text-[10px] font-black uppercase border transition-all flex items-center justify-center gap-2 ${platform === 'tiktok' ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-950 border-slate-800 text-slate-500'}`}>TikTok</button>
                    <button onClick={() => setPlatform('youtube')} className={`flex-1 py-4 rounded-2xl text-[10px] font-black uppercase border transition-all flex items-center justify-center gap-2 ${platform === 'youtube' ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-950 border-slate-800 text-slate-500'}`}>YouTube</button>
                  </div>
               </div>
               <div className="space-y-3">
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest px-1">Visual Direction</label>
                  <select value={selectedStyle} onChange={(e) => setSelectedStyle(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-4 text-[10px] font-black text-slate-300 outline-none">
                    {VISUAL_STYLES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
               </div>
            </div>

            <button
              onClick={startNewProject}
              disabled={isGenerating || !topic.trim()}
              className={`w-full py-6 rounded-3xl font-black text-xs uppercase tracking-[0.3em] transition-all shadow-2xl flex items-center justify-center gap-3 ${
                isGenerating ? 'bg-slate-800 text-slate-600' : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/30'
              }`}
            >
              {isGenerating ? `STEP: ${currentStep.toUpperCase()}...` : 'START PRODUCTION FLOW'}
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8">
        {projects.map((p) => (
          <div key={p.id} className="bg-slate-900 border border-slate-800 rounded-[40px] overflow-hidden flex flex-col md:flex-row shadow-2xl">
            <div className="w-full md:w-64 aspect-[9/16] bg-slate-950 flex items-center justify-center relative">
              {p.videoUrl ? <video src={p.videoUrl} className="w-full h-full object-cover" controls /> : (
                <div className="text-center p-8 space-y-3">
                  <div className="w-12 h-12 bg-slate-900 rounded-2xl border border-slate-800 flex items-center justify-center text-slate-700 mx-auto">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth={1} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
                  </div>
                  <span className="text-[9px] font-black text-slate-600 uppercase tracking-widest">Awaiting Render</span>
                </div>
              )}
              {p.status === 'scripted' && (
                <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center">
                  <p className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.2em] mb-4">Script Compiled</p>
                  <button onClick={() => renderProject(p.id)} className="w-full py-4 bg-white text-black text-[10px] font-black uppercase rounded-2xl hover:scale-105 transition-transform">Initialize Assets</button>
                </div>
              )}
            </div>

            <div className="flex-1 p-10 flex flex-col">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <div className="flex gap-2 mb-2">
                    <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest bg-indigo-500/10 px-2 py-1 rounded-md">{p.platform}</span>
                    <span className="text-[9px] font-black text-purple-400 uppercase tracking-widest bg-purple-500/10 px-2 py-1 rounded-md">{p.style}</span>
                  </div>
                  <h4 className="text-2xl font-black text-white italic truncate">{p.topic}</h4>
                </div>
                <button onClick={() => deleteProject(p.id)} className="text-slate-700 hover:text-red-500 transition-colors"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-4v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button>
              </div>
              <div className="bg-slate-950 rounded-[32px] p-8 mb-6 flex-1 border border-slate-800">
                <p className="text-xs text-slate-400 leading-relaxed italic line-clamp-6">"{p.script}"</p>
              </div>
              <div className="flex flex-col sm:flex-row gap-4 justify-between items-center text-[9px] font-black text-slate-600 uppercase tracking-widest border-t border-slate-800 pt-6">
                <div className="flex items-center gap-4">
                  {p.audioUrl && <audio src={p.audioUrl} controls className="h-8 w-48 opacity-40 hover:opacity-100 transition-opacity" />}
                  <span>{p.timestamp.toLocaleDateString()}</span>
                </div>
                <span className={p.status === 'completed' ? 'text-emerald-500' : 'text-amber-500'}>{p.status}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default CreatorStudio;
