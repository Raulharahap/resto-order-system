import { useState } from 'react';
import { apiService } from '../services/api';
import { Store, Lock, KeyRound, ArrowRight, QrCode, User, Loader2, ShieldCheck } from 'lucide-react';

const QUICK_ACCOUNTS = [
    { label: 'Owner', username: 'owner', pin: '1234', color: 'bg-red-50 text-[#b81d24] border-red-200 hover:bg-red-100' },
    { label: 'Kasir', username: 'kasir', pin: '1111', color: 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100' },
    { label: 'Dapur', username: 'dapur', pin: '2222', color: 'bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-100' },
];

export default function AdminLogin({ onLoginSuccess }) {
    const [username, setUsername] = useState('owner');
    const [pin, setPin] = useState('');
    const [error, setError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleLogin = async (e) => {
        e.preventDefault();
        setError('');
        setIsSubmitting(true);
        try {
            const res = await apiService.login(username.trim(), pin.trim());
            if (onLoginSuccess) {
                onLoginSuccess(res.user);
            }
        } catch (err) {
            setError(err.message || 'Username atau PIN salah');
            setPin('');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleQuickFill = (acc) => {
        setUsername(acc.username);
        setPin(acc.pin);
        setError('');
    };

    return (
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 font-sans">
            <div className="bg-white w-full max-w-md rounded-3xl shadow-xl overflow-hidden border border-slate-200">

                {/* Header Merah KDS */}
                <div className="bg-[#b81d24] p-8 text-center text-white relative">
                    <div className="bg-white/20 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 backdrop-blur-sm shadow-inner">
                        <Store size={32} className="text-white" />
                    </div>
                    <h1 className="text-2xl font-black tracking-wider">GACOAN KDS</h1>
                    <p className="text-red-200 text-xs mt-1 font-semibold uppercase tracking-widest flex items-center justify-center gap-1.5">
                        <ShieldCheck size={14} /> Kitchen, POS & Admin Portal (JWT)
                    </p>
                </div>

                {/* Form Login Username + PIN */}
                <div className="p-8 space-y-5">
                    <form onSubmit={handleLogin} className="space-y-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                                Username Staf
                            </label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <User size={18} className="text-slate-400" />
                                </div>
                                <input
                                    type="text"
                                    required
                                    value={username}
                                    onChange={(e) => { setUsername(e.target.value); setError(''); }}
                                    placeholder="owner / kasir / dapur"
                                    className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold text-slate-800 outline-none focus:bg-white focus:border-[#b81d24] focus:ring-2 focus:ring-red-100 transition"
                                />
                            </div>
                        </div>

                        <div>
                            <div className="flex justify-between items-center mb-1.5">
                                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                                    PIN Akses Staf
                                </label>
                                <span className="text-[10px] bg-slate-100 text-slate-500 font-bold px-2 py-0.5 rounded">
                                    Terverifikasi Backend JWT
                                </span>
                            </div>

                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <KeyRound size={18} className="text-slate-400" />
                                </div>
                                <input
                                    type="password"
                                    required
                                    maxLength={12}
                                    value={pin}
                                    onChange={(e) => { setPin(e.target.value); setError(''); }}
                                    placeholder="Masukkan PIN staf"
                                    className={`w-full pl-11 pr-4 py-3 bg-slate-50 border rounded-2xl text-base font-bold tracking-widest outline-none transition-all ${
                                        error ? 'border-red-500 ring-2 ring-red-100' : 'border-slate-200 focus:bg-white focus:border-[#b81d24] focus:ring-2 focus:ring-red-100'
                                    }`}
                                    autoFocus
                                />
                            </div>
                        </div>

                        {error && (
                            <p className="text-xs text-red-600 font-bold text-center bg-red-50 border border-red-200 rounded-xl py-2 px-3">
                                ⚠️ {error}
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="w-full bg-[#b81d24] hover:bg-red-800 active:scale-[0.98] text-white font-bold py-3.5 rounded-2xl shadow-lg shadow-red-600/30 flex justify-center items-center gap-2 transition-all cursor-pointer disabled:opacity-60"
                        >
                            {isSubmitting ? (
                                <>
                                    <Loader2 size={18} className="animate-spin" />
                                    <span>Memverifikasi...</span>
                                </>
                            ) : (
                                <>
                                    <Lock size={18} /> Masuk ke Portal Staf <ArrowRight size={18} />
                                </>
                            )}
                        </button>
                    </form>

                    {/* Akun Demo Cepat per Role */}
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2">
                        <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider text-center">
                            Akun Default Pengujian Role:
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                            {QUICK_ACCOUNTS.map((acc) => (
                                <button
                                    key={acc.username}
                                    type="button"
                                    onClick={() => handleQuickFill(acc)}
                                    className={`py-2 px-2 rounded-xl border text-[11px] font-extrabold transition cursor-pointer ${acc.color}`}
                                >
                                    {acc.label}
                                    <span className="block text-[9px] font-mono font-semibold opacity-80">
                                        {acc.username} / {acc.pin}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="relative my-2">
                        <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-200"></div></div>
                        <div className="relative flex justify-center text-xs uppercase"><span className="bg-white px-3 text-slate-400 font-bold text-[10px]">Atau Simulasi Pelanggan</span></div>
                    </div>

                    <a
                        href="/?meja=18"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold py-3 rounded-2xl flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                        <QrCode size={16} className="text-red-600" />
                        <span>Buka Halaman Pelanggan (Meja 18)</span>
                    </a>
                </div>
            </div>
        </div>
    );
}
