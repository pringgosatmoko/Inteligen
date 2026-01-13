
import React, { useState, useRef, useEffect, useContext } from 'react';
import { aiService } from '../services/gemini';
import { ConfigContext } from '../App';
import { decodeBase64, encodeBase64, convertAudioToPCM, float32ToInt16 } from '../audio-utils';

const VoiceLab: React.FC = () => {
  const { config } = useContext(ConfigContext);
  const [isActive, setIsActive] = useState(false);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'listening' | 'speaking'>('idle');
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const outputContextRef = useRef<AudioContext | null>(null);
  const sessionPromiseRef = useRef<any>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const micStreamRef = useRef<MediaStream | null>(null);
  
  // Visualizer refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const analyzerRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number>(0);

  const startSession = async () => {
    if (config.provider !== 'gemini-native') {
      alert("Fitur Live saat ini hanya tersedia untuk provider Gemini Native.");
      return;
    }

    try {
      setStatus('connecting');
      setIsActive(true);

      // Initialize Audio Contexts
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      // Setup Visualizer Analyzer
      analyzerRef.current = audioContextRef.current.createAnalyser();
      analyzerRef.current.fftSize = 256;

      // Connect to Gemini Live
      sessionPromiseRef.current = aiService.connectLive({
        onopen: async () => {
          setStatus('listening');
          try {
            micStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
            const source = audioContextRef.current!.createMediaStreamSource(micStreamRef.current);
            const scriptProcessor = audioContextRef.current!.createScriptProcessor(4096, 1, 1);

            source.connect(analyzerRef.current!);
            
            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const pcmData = float32ToInt16(inputData);
              const base64Data = encodeBase64(pcmData);
              
              sessionPromiseRef.current?.then((session: any) => {
                session.sendRealtimeInput({
                  media: { data: base64Data, mimeType: 'audio/pcm;rate=16000' }
                });
              });
            };

            source.connect(scriptProcessor);
            scriptProcessor.connect(audioContextRef.current!.destination);
            drawVisualizer();
          } catch (err) {
            console.error("Mic error:", err);
            stopSession();
          }
        },
        onmessage: async (message: any) => {
          const audioBase64 = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
          
          if (audioBase64) {
            setStatus('speaking');
            const audioCtx = outputContextRef.current;
            if (!audioCtx || audioCtx.state === 'closed') return;

            nextStartTimeRef.current = Math.max(nextStartTimeRef.current, audioCtx.currentTime);
            
            const pcmBuffer = decodeBase64(audioBase64);
            const audioBuffer = await convertAudioToPCM(pcmBuffer, audioCtx, 24000, 1);
            
            const source = audioCtx.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(audioCtx.destination);
            
            source.onended = () => {
              activeSourcesRef.current.delete(source);
              if (activeSourcesRef.current.size === 0) setStatus('listening');
            };
            
            source.start(nextStartTimeRef.current);
            nextStartTimeRef.current += audioBuffer.duration;
            activeSourcesRef.current.add(source);
          }

          if (message.serverContent?.interrupted) {
            activeSourcesRef.current.forEach(s => {
              try { s.stop(); } catch(e) {}
            });
            activeSourcesRef.current.clear();
            nextStartTimeRef.current = 0;
            setStatus('listening');
          }
        },
        onerror: (e: any) => {
          console.error("Live Error:", e);
          stopSession();
        },
        onclose: () => {
          stopSession();
        }
      });

    } catch (err: any) {
      alert("Gagal memulai sesi: " + err.message);
      stopSession();
    }
  };

  const stopSession = () => {
    setIsActive(false);
    setStatus('idle');
    
    cancelAnimationFrame(animationFrameRef.current);
    micStreamRef.current?.getTracks().forEach(t => t.stop());
    
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {});
    }
    if (outputContextRef.current && outputContextRef.current.state !== 'closed') {
      outputContextRef.current.close().catch(() => {});
    }
    
    sessionPromiseRef.current?.then((s: any) => s.close());
    sessionPromiseRef.current = null;
  };

  const drawVisualizer = () => {
    if (!canvasRef.current || !analyzerRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d')!;
    const bufferLength = analyzerRef.current.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const render = () => {
      if (!isActive) return;
      animationFrameRef.current = requestAnimationFrame(render);
      analyzerRef.current!.getByteFrequencyData(dataArray);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;
      const radius = 60 + (status === 'speaking' ? 20 : 0);

      // Draw outer pulse
      const avg = dataArray.reduce((a, b) => a + b) / bufferLength;
      const pulse = avg * 0.5;

      ctx.beginPath();
      ctx.arc(centerX, centerY, radius + pulse, 0, Math.PI * 2);
      ctx.strokeStyle = status === 'speaking' ? '#818cf8' : '#4f46e5';
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.2;
      ctx.stroke();

      // Draw freq bars in circle
      for (let i = 0; i < bufferLength; i++) {
        const barHeight = dataArray[i] * 0.4;
        const angle = (i * Math.PI * 2) / bufferLength;
        const x1 = centerX + Math.cos(angle) * radius;
        const y1 = centerY + Math.sin(angle) * radius;
        const x2 = centerX + Math.cos(angle) * (radius + barHeight);
        const y2 = centerY + Math.sin(angle) * (radius + barHeight);

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = status === 'speaking' ? '#c084fc' : '#6366f1';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.8;
        ctx.stroke();
      }
    };
    render();
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[500px] space-y-12 py-10">
      <div className="relative w-full max-w-md flex flex-col items-center">
        <div className={`absolute -inset-10 bg-indigo-500/20 blur-[100px] rounded-full transition-opacity duration-1000 ${isActive ? 'opacity-100' : 'opacity-0'}`}></div>
        
        <div className="relative">
          <canvas 
            ref={canvasRef} 
            width={400} 
            height={400} 
            className="w-full h-auto max-w-[320px] md:max-w-[400px]"
          />
          
          <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 rounded-full flex items-center justify-center transition-all duration-500 border-2 ${
            isActive ? 'border-indigo-500/50 bg-indigo-500/10 shadow-[0_0_30px_rgba(79,70,229,0.3)]' : 'border-slate-800 bg-slate-900'
          }`}>
             {status === 'connecting' ? (
               <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
             ) : (
               <svg className={`w-12 h-12 transition-colors ${isActive ? 'text-indigo-400' : 'text-slate-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z" />
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 10v2a7 7 0 01-14 0v-2M12 18v4M8 22h8" />
               </svg>
             )}
          </div>
        </div>

        <div className="mt-8 text-center space-y-2">
           <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-purple-400">
             {status === 'idle' && "Siap Mengobrol?"}
             {status === 'connecting' && "Menghubungkan Sesi..."}
             {status === 'listening' && "Mendengarkan..."}
             {status === 'speaking' && "Gemini Sedang Berbicara"}
           </h2>
           <p className="text-slate-500 text-sm max-w-xs">
             {status === 'idle' && "Tekan mulai untuk melakukan percakapan suara real-time dengan latensi rendah."}
             {status === 'listening' && "Silakan bicara, saya mendengarkan Anda."}
             {status === 'speaking' && "AI sedang memberikan respon suara."}
           </p>
        </div>
      </div>

      <div className="flex flex-col gap-4 w-full max-w-xs">
        {!isActive ? (
          <button 
            onClick={startSession}
            className="group relative px-8 py-5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-[24px] font-bold transition-all shadow-xl shadow-indigo-600/30 active:scale-95 overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:animate-[shimmer_1.5s_infinite]"></div>
            Start Conversation
          </button>
        ) : (
          <button 
            onClick={stopSession}
            className="px-8 py-5 bg-red-600/10 border border-red-500/50 hover:bg-red-600 text-red-500 hover:text-white rounded-[24px] font-bold transition-all active:scale-95"
          >
            End Session
          </button>
        )}
        
        <div className="flex justify-center gap-2">
           <div className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest border transition-colors ${
             isActive ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500' : 'bg-slate-800 border-slate-700 text-slate-500'
           }`}>
             Live: {isActive ? 'Active' : 'Offline'}
           </div>
           <div className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest bg-slate-800 border border-slate-700 text-slate-500">
             PCM 16k/24k
           </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-2xl px-4">
        <div className="p-5 bg-slate-900/50 border border-slate-800 rounded-3xl backdrop-blur-sm">
          <div className="w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center text-indigo-400 mb-3">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
          </div>
          <h5 className="text-sm font-bold text-slate-200 mb-1">Ultra-Low Latency</h5>
          <p className="text-xs text-slate-500 leading-relaxed">Streaming audio dua arah memberikan respon instan tanpa jeda pemrosesan teks tradisional.</p>
        </div>
        <div className="p-5 bg-slate-900/50 border border-slate-800 rounded-3xl backdrop-blur-sm">
          <div className="w-8 h-8 rounded-lg bg-purple-500/10 flex items-center justify-center text-purple-400 mb-3">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 016 0v6a3 3 0 01-3 3z" /></svg>
          </div>
          <h5 className="text-sm font-bold text-slate-200 mb-1">Native Audio Support</h5>
          <p className="text-xs text-slate-500 leading-relaxed">Model ini dilatih langsung pada data audio, memahami emosi dan intonasi suara Anda dengan lebih baik.</p>
        </div>
      </div>
    </div>
  );
};

export default VoiceLab;
