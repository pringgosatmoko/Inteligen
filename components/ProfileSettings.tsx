
import React, { useState, useContext } from 'react';
import { supabase } from '../services/supabase';
import { ConfigContext } from '../App';

const ProfileSettings: React.FC = () => {
  const { user } = useContext(ConfigContext);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setMessage({ type: 'error', text: 'Password tidak cocok.' });
      return;
    }
    if (newPassword.length < 6) {
      setMessage({ type: 'error', text: 'Minimal 6 karakter.' });
      return;
    }

    setIsLoading(true);
    setMessage(null);

    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setMessage({ type: 'success', text: 'Berhasil! Gunakan password baru ini untuk login berikutnya.' });
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto animate-in fade-in zoom-in duration-500">
      <div className="bg-slate-900/50 border border-slate-800 rounded-[40px] p-8 sm:p-10 backdrop-blur-3xl shadow-2xl">
        <div className="text-center mb-10">
          <div className="w-20 h-20 rounded-[28px] bg-indigo-600/10 border border-indigo-500/20 flex items-center justify-center text-indigo-500 mx-auto mb-6 shadow-2xl">
            <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h2 className="text-xl font-black text-white italic tracking-widest uppercase">Ganti Password</h2>
          <p className="text-[9px] text-slate-500 font-bold uppercase tracking-[0.3em] mt-1">{user?.email}</p>
        </div>

        <form onSubmit={handleUpdatePassword} className="space-y-5">
          <div className="space-y-2">
            <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest px-1">Password Baru</label>
            <input 
              type="password" required value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Masukkan password baru"
              className="w-full bg-black/40 border border-slate-800 rounded-2xl px-6 py-4 text-xs text-white focus:border-indigo-500 outline-none transition-all placeholder:text-slate-800"
            />
          </div>
          <div className="space-y-2">
            <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest px-1">Ulangi Password Baru</label>
            <input 
              type="password" required value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ketik ulang password baru"
              className="w-full bg-black/40 border border-slate-800 rounded-2xl px-6 py-4 text-xs text-white focus:border-indigo-500 outline-none transition-all placeholder:text-slate-800"
            />
          </div>

          {message && (
            <div className={`p-4 rounded-2xl border text-[9px] font-black uppercase tracking-wider text-center ${message.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-red-500/10 border-red-500/30 text-red-400'}`}>
              {message.text}
            </div>
          )}

          <button 
            type="submit"
            disabled={isLoading || !newPassword}
            className="w-full py-5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-30 text-white rounded-2xl font-black uppercase text-[10px] tracking-[0.2em] shadow-xl shadow-indigo-600/20 active:scale-95 transition-all flex items-center justify-center gap-3"
          >
            {isLoading ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> : 'Simpan Password Baru'}
          </button>
        </form>

        <div className="mt-10 pt-8 border-t border-white/5">
           <p className="text-[8px] text-slate-600 leading-relaxed uppercase font-black text-center tracking-widest">
             Satmoko Intelligence • Automated Self-Security Unit
           </p>
        </div>
      </div>
    </div>
  );
};

export default ProfileSettings;
