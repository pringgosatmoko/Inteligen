
import React, { useState, useEffect } from 'react';
import { supabase, dbService } from '../services/supabase';

const Login: React.FC = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [registrationSuccess, setRegistrationSuccess] = useState(false);
  const [isAdminDetected, setIsAdminDetected] = useState(false);

  useEffect(() => {
    if (email.toLowerCase() === 'pringgosatmoko@gmail.com') {
      setIsAdminDetected(true);
    } else {
      setIsAdminDetected(false);
    }
  }, [email]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({ 
          email, 
          password,
          options: {
            data: {
              role: 'user',
              status: 'pending'
            }
          }
        });
        if (error) throw error;
        
        // Success state
        setRegistrationSuccess(true);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const contactAdmin = () => {
    window.open('https://t.me/pringgosatmoko', '_blank');
  };

  if (registrationSuccess) {
    return (
      <div className="h-screen w-full satmoko-bg flex items-center justify-center p-6 overflow-hidden relative">
        <div className="absolute inset-0 bg-black/60 backdrop-blur-md"></div>
        <div className="w-full max-w-md bg-slate-900/60 border border-emerald-500/30 rounded-[40px] p-10 shadow-2xl relative z-10 backdrop-blur-3xl animate-in zoom-in duration-500 text-center">
          <div className="w-20 h-20 rounded-full bg-emerald-500/10 border border-emerald-500/50 flex items-center justify-center mx-auto mb-8 animate-pulse">
            <svg className="w-10 h-10 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-2xl font-black text-white italic uppercase tracking-widest mb-4">Registration Sent!</h2>
          <div className="space-y-6 text-left mb-8">
            <div className="flex gap-4">
              <div className="w-6 h-6 rounded-lg bg-indigo-600/20 text-indigo-400 flex items-center justify-center text-[10px] font-bold shrink-0">1</div>
              <p className="text-[11px] text-slate-300 leading-relaxed">Cek email Anda dan klik tautan konfirmasi (jika ada) untuk mengaktifkan akun.</p>
            </div>
            <div className="flex gap-4">
              <div className="w-6 h-6 rounded-lg bg-indigo-600/20 text-indigo-400 flex items-center justify-center text-[10px] font-bold shrink-0">2</div>
              <p className="text-[11px] text-slate-300 leading-relaxed">Admin Satmoko akan meninjau data Anda. Status pendaftaran adalah <strong>PENDING</strong>.</p>
            </div>
            <div className="flex gap-4">
              <div className="w-6 h-6 rounded-lg bg-indigo-600/20 text-indigo-400 flex items-center justify-center text-[10px] font-bold shrink-0">3</div>
              <p className="text-[11px] text-slate-300 leading-relaxed">Gunakan email & password tadi untuk masuk setelah mendapat persetujuan.</p>
            </div>
          </div>
          
          <div className="space-y-3">
            <button onClick={contactAdmin} className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-indigo-500 transition-all active:scale-95">Fast Approval via Telegram</button>
            <button onClick={() => setRegistrationSuccess(false)} className="w-full py-4 text-slate-500 text-[9px] font-black uppercase tracking-widest hover:text-slate-300 transition-colors">Back to Login</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-full satmoko-bg flex items-center justify-center p-6 overflow-hidden relative">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"></div>
      
      <div className="w-full max-w-md bg-slate-900/40 border border-white/10 rounded-[40px] p-8 sm:p-10 shadow-2xl relative z-10 backdrop-blur-3xl animate-in fade-in zoom-in duration-500">
        <div className="text-center mb-10">
          <div className={`w-24 h-24 rounded-full flex items-center justify-center text-white mx-auto mb-6 shadow-2xl transition-all duration-700 neon-ring overflow-hidden ${isAdminDetected ? 'bg-red-600/20' : 'bg-indigo-600/10'}`}>
            <svg className="w-12 h-12" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
          </div>
          <h1 className="text-3xl font-black tracking-tighter text-white italic">SATMOKO</h1>
          <div className="flex items-center justify-center gap-2 mt-1">
            <div className={`h-px w-8 ${isAdminDetected ? 'bg-red-500' : 'bg-indigo-500'}`}></div>
            <p className="text-slate-400 text-[10px] uppercase tracking-[0.3em] font-black">
              {isAdminDetected ? 'Admin Access' : 'Creative Studio AI'}
            </p>
            <div className={`h-px w-8 ${isAdminDetected ? 'bg-red-500' : 'bg-indigo-500'}`}></div>
          </div>
        </div>

        <form onSubmit={handleAuth} className="space-y-4">
          <div className="space-y-2">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest px-1">Identity Terminal</label>
            <input 
              type="email" required value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="w-full bg-black/40 border border-white/10 rounded-2xl px-6 py-4 text-sm focus:border-indigo-500 outline-none transition-all placeholder:text-slate-700 text-white"
            />
          </div>
          <div className="space-y-2">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest px-1">Access Cipher</label>
            <input 
              type="password" required value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-black/40 border border-white/10 rounded-2xl px-6 py-4 text-sm focus:border-indigo-500 outline-none transition-all placeholder:text-slate-700 text-white"
            />
          </div>

          {error && (
            <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl animate-in shake">
              <p className="text-[11px] text-red-400 font-bold">{error}</p>
            </div>
          )}

          <button 
            disabled={isLoading}
            className={`w-full py-5 rounded-2xl font-black text-xs uppercase tracking-[0.2em] transition-all shadow-2xl active:scale-95 flex items-center justify-center gap-3 mt-4 ${
              isAdminDetected 
                ? 'bg-red-600 hover:bg-red-500 text-white shadow-red-600/20' 
                : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/20'
            }`}
          >
            {isLoading ? (
              <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
            ) : (isLogin ? 'Initiate Access' : 'Register Node')}
          </button>
        </form>

        <div className="mt-8 flex flex-col gap-4 text-center">
          <button 
            onClick={() => setIsLogin(!isLogin)}
            className="text-[10px] font-black text-slate-500 uppercase tracking-widest hover:text-white transition-all"
          >
            {isLogin ? "Belum punya akun? Daftar Node Baru" : "Sudah punya akun? Terminal Login"}
          </button>
          
          <button 
            onClick={contactAdmin}
            className="text-[9px] font-bold text-indigo-400/60 uppercase tracking-widest hover:text-indigo-400 transition-all flex items-center justify-center gap-2"
          >
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24"><path d="M12 0c-6.627 0-12 5.373-12 12s5.373 12 12 12 12-5.373 12-12-5.373-12-12-12zm4.467 8.246l-1.98 9.33c-.145.674-.547.838-1.112.518l-3.017-2.221-1.457 1.401c-.161.161-.295.295-.604.295l.216-3.071 5.59-5.048c.243-.216-.054-.337-.377-.121l-6.91 4.351-2.97-.928c-.645-.202-.658-.645.135-.953l11.595-4.469c.537-.195 1.006.128.832.941z"/></svg>
            Lupa Password atau Aktivasi? Hubungi Admin
          </button>
        </div>

        <div className="mt-8 pt-8 border-t border-white/5 text-center">
          <p className="text-[9px] font-black text-slate-700 uppercase tracking-[0.5em]">© Satmoko Studio AI</p>
        </div>
      </div>
    </div>
  );
};

export default Login;
