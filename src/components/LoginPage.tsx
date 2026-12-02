import React, { useState } from 'react';
import { useGRC } from '../context/GRCContext';
import { 
  Lock, 
  User, 
  ArrowRight, 
  Eye, 
  EyeOff, 
  AlertCircle,
  Sun,
  Moon
} from 'lucide-react';

interface LoginPageProps {
  onSuccess?: () => void;
  onExploreAsGuest?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onSuccess, onExploreAsGuest }) => {
  const { login, theme, toggleTheme } = useGRC();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);

    try {
      const res = await login(identifier, password);
      if (res.success) {
        if (onSuccess) onSuccess();
      } else {
        setErrorMessage(res.error || 'Gagal masuk. Periksa kembali kredensial Anda.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f8f9] dark:bg-slate-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden transition-colors">
      {/* Background Subtle Gradient & Accents */}
      <div className="absolute inset-0 bg-radial from-[#06B3BC]/18 via-[#16AF97]/6 to-transparent dark:from-[#007376]/28 dark:via-slate-900/40 dark:to-slate-950 pointer-events-none" />

      {/* Top-Right Theme Toggle */}
      <div className="absolute top-4 right-4 z-20">
        <button
          type="button"
          role="switch"
          aria-checked={theme === 'dark'}
          aria-label={theme === 'dark' ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
          onClick={toggleTheme}
          className="inline-flex items-center p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 hover:border-[#06B3BC]/50 transition-colors cursor-pointer"
        >
          <span
            className={`p-1.5 rounded-md transition-colors ${
              theme === 'light'
                ? 'bg-[#E4872D]/15 text-[#E4872D]'
                : 'text-slate-400'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
          </span>
          <span
            className={`p-1.5 rounded-md transition-colors ${
              theme === 'dark'
                ? 'bg-[#007376]/30 text-[#06B3BC]'
                : 'text-slate-400'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
          </span>
        </button>
      </div>

      {/* Main Container */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10 px-4">
        {/* Ministry Brand Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-white dark:bg-slate-900 shadow-md shadow-[#007376]/10 dark:shadow-none mb-3 p-2.5 border border-slate-200/90 dark:border-slate-800">
            <img 
              src="./assets/aistudio/favicon_f44d1301.png" 
              alt="Logo MonGRC Kemenkes" 
              className="w-full h-full object-contain" 
            />
          </div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#007376] dark:text-[#06B3BC] mb-1">
            Kementerian Kesehatan Republik Indonesia
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            MonGRC · Ditjen P2
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 font-medium">
            Sistem Monitoring Governance, Risk &amp; Compliance
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-lg shadow-slate-200/70 dark:shadow-none p-6 sm:p-8 border border-slate-200/90 dark:border-slate-800 border-t-2 border-t-[#007376] dark:border-t-[#06B3BC]">
          <div className="mb-5 pb-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                Masuk ke Akun Anda
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Gunakan Username atau Email Dinas yang Terdaftar
              </p>
            </div>
            <div className="p-2 rounded-lg bg-[#007376]/8 dark:bg-[#06B3BC]/12 text-[#007376] dark:text-[#06B3BC]">
              <Lock className="w-4 h-4" />
            </div>
          </div>

          {errorMessage && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/80 text-xs text-rose-800 dark:text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {/* Identifier input */}
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Username atau Email
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400 dark:text-slate-500">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={e => setIdentifier(e.target.value)}
                  placeholder="Masukkan username atau email dinas..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-[#007376] dark:focus:ring-[#06B3BC] focus:border-transparent focus:bg-white dark:focus:bg-slate-800 transition-all text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>
            </div>

            {/* Password input */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block font-semibold text-slate-700 dark:text-slate-300">
                  Kata Sandi (Password)
                </label>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400 dark:text-slate-500">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi..."
                  className="w-full pl-9 pr-10 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-[#007376] dark:focus:ring-[#06B3BC] focus:border-transparent focus:bg-white dark:focus:bg-slate-800 transition-all text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(prev => !prev)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 dark:text-slate-500 hover:text-[#007376] dark:hover:text-[#06B3BC] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Remember Me */}
            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={e => setRememberMe(e.target.checked)}
                  className="ui-checkbox"
                />
                <span className="text-slate-600 dark:text-slate-400 text-[11px]">Ingat sesi login ini</span>
              </label>

              <span className="text-[11px] font-medium text-[#007376] dark:text-[#06B3BC] hover:underline cursor-pointer" title="Hubungi Bagian Kepegawaian & TI Setditjen P2">
                Lupa sandi?
              </span>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 py-2.5 px-4 bg-[#007376] hover:bg-[#005d60] dark:bg-[#007376] dark:hover:bg-[#06B3BC] dark:hover:text-slate-950 text-white font-semibold rounded-lg shadow-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              <span>{isLoading ? 'Memverifikasi...' : 'Masuk ke Sistem'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Optional Guest Explorer */}
          {onExploreAsGuest && (
            <div className="mt-4 pt-3 text-center border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={onExploreAsGuest}
                className="text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-[#007376] dark:hover:text-[#06B3BC] transition-colors cursor-pointer"
              >
                Lanjutkan melihat dashboard sebagai Tamu (Mode Hanya Baca)
              </button>
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="text-center mt-6 text-xs text-slate-500 dark:text-slate-400">
          <span>&copy; {new Date().getFullYear()} Direktorat Jenderal Penanggulangan Penyakit</span>
        </div>
      </div>
    </div>
  );
};
