import React, { useState } from 'react';
import { Lock, User, Radio, ArrowRight, AlertCircle, ShieldCheck } from 'lucide-react';

interface PrivateLoginViewProps {
  onLoginSuccess: (token: string, user: any) => void;
}

export const PrivateLoginView: React.FC<PrivateLoginViewProps> = ({ onLoginSuccess }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Ошибка авторизации');
      }

      onLoginSuccess(data.token, data.user);
    } catch (err: any) {
      setError(err.message || 'Неверный логин или пароль');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#09090b] flex flex-col items-center justify-center p-4 sm:p-6 text-[#fafafa] select-none relative overflow-hidden">
      {/* Subtle Background Glows */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-[#f27d26]/5 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md relative z-10 animate-fade-in">
        {/* Brand Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#18181b] border border-[#27272a] shadow-xl text-[#f27d26] mb-3">
            <Radio className="w-7 h-7 animate-pulse" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center justify-center gap-2">
            AuraCloud
          </h1>
          <p className="text-xs text-[#71717a] mt-1 font-medium">
            Персональный приватный медиа-сервер
          </p>
        </div>

        {/* Security Notification Banner */}
        <div className="mb-5 p-3.5 rounded-xl bg-[#18181b] border border-[#27272a] flex items-start gap-3">
          <div className="p-1.5 rounded-lg bg-[#f27d26]/10 text-[#f27d26] flex-shrink-0 mt-0.5">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="text-[11px] leading-relaxed text-[#a1a1aa]">
            <span className="font-semibold text-white block mb-0.5">Закрытый доступ</span>
            Все страницы и фонотека защищены. Войдите в свою учетную запись. Регистрация доступна только по ссылке-приглашению администратора.
          </div>
        </div>

        {/* Card Form */}
        <div className="bg-[#121216] border border-[#27272a] rounded-2xl p-6 sm:p-7 shadow-2xl">
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#a1a1aa] mb-1.5">
                Имя пользователя (Логин)
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#52525b] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  autoFocus
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Введите логин"
                  className="w-full bg-[#09090b] border border-[#27272a] rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-[#52525b] focus:outline-none focus:border-[#f27d26] transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#a1a1aa] mb-1.5">
                Пароль
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#52525b] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-[#09090b] border border-[#27272a] rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-[#52525b] focus:outline-none focus:border-[#f27d26] transition-colors"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-[#f27d26] hover:bg-[#d96c1d] disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer mt-2"
            >
              {loading ? (
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span>Войти в систему</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Informational Footer */}
        <p className="text-center text-[11px] text-[#52525b] mt-5 leading-relaxed">
          Если вам отправили публичную ссылку на трек или плейлист, откройте её по прямому адресу ссылки.
        </p>
      </div>
    </div>
  );
};
