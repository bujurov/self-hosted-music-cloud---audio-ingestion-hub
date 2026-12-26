import React, { useState, useEffect } from 'react';
import { KeyRound, Lock, AlertCircle, CheckCircle2, ArrowRight } from 'lucide-react';

interface PasswordResetViewProps {
  token: string;
  onSuccess: () => void;
  onCancel: () => void;
}

export const PasswordResetView: React.FC<PasswordResetViewProps> = ({
  token,
  onSuccess,
  onCancel,
}) => {
  const [loading, setLoading] = useState(true);
  const [valid, setValid] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<{ username: string; displayName: string } | null>(null);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [resetDone, setResetDone] = useState(false);

  useEffect(() => {
    checkToken();
  }, [token]);

  const checkToken = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/auth/reset-info/${encodeURIComponent(token)}`);
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setValid(false);
        setError(data.error || 'Ссылка сброса недействительна или срок действия истек');
      } else {
        setValid(true);
        setUser(data.user);
      }
    } catch {
      setValid(false);
      setError('Ошибка соединения с сервером при проверке ссылки');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (password.length < 6) {
      setFormError('Пароль должен содержать минимум 6 символов');
      return;
    }

    if (password !== confirmPassword) {
      setFormError('Введенные пароли не совпадают');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword: password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Не удалось сбросить пароль');
      }

      setResetDone(true);
      setTimeout(() => {
        onSuccess();
      }, 2000);
    } catch (err: any) {
      setFormError(err.message || 'Ошибка при сохранении пароля');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-[#fafafa] flex items-center justify-center p-4 select-none relative overflow-hidden">
      <div className="w-full max-w-md bg-[#121216] border border-[#27272a] rounded-2xl p-6 sm:p-8 shadow-2xl relative z-10">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 bg-[#f27d26] rounded-xl flex items-center justify-center text-white shadow-lg mb-3">
            <KeyRound className="w-6 h-6 stroke-[2.2]" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-white">Сброс пароля</h1>
          <p className="text-xs text-[#a1a1aa] mt-1">AuraCloud Account Recovery</p>
        </div>

        {loading ? (
          <div className="py-12 text-center space-y-3">
            <div className="w-8 h-8 border-2 border-[#f27d26] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-[#a1a1aa]">Проверка ссылки восстановления...</p>
          </div>
        ) : !valid ? (
          <div className="text-center py-4 space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/30 text-red-400 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-white">Ссылка недействительна</h2>
              <p className="text-xs text-[#a1a1aa]">{error}</p>
            </div>
            <button
              onClick={onCancel}
              className="w-full py-2.5 px-4 rounded-xl bg-[#27272a] hover:bg-[#3f3f46] text-white text-xs font-semibold transition-colors"
            >
              Вернуться на главную
            </button>
          </div>
        ) : resetDone ? (
          <div className="text-center py-6 space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-white">Пароль успешно обновлен!</h2>
              <p className="text-xs text-[#a1a1aa]">Вы будете перенаправлены на форму входа...</p>
            </div>
          </div>
        ) : (
          <div>
            <div className="mb-4 p-3 bg-[#18181b] border border-[#27272a] rounded-xl text-xs text-[#a1a1aa]">
              Сброс пароля для аккаунта:{' '}
              <span className="font-semibold text-white">
                {user?.displayName} (@{user?.username})
              </span>
            </div>

            {formError && (
              <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-400 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleReset} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#a1a1aa] mb-1.5">
                  Новый пароль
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

              <div>
                <label className="block text-xs font-medium text-[#a1a1aa] mb-1.5">
                  Подтвердите новый пароль
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#52525b] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-[#09090b] border border-[#27272a] rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-[#52525b] focus:outline-none focus:border-[#f27d26] transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 rounded-xl bg-[#f27d26] hover:bg-[#d96c1d] disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-lg shadow-[#f27d26]/20 cursor-pointer"
              >
                {submitting ? 'Сохранение...' : 'Установить новый пароль'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
