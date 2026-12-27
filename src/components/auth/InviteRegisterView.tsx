import React, { useState, useEffect } from 'react';
import { Radio, ShieldCheck, UserPlus, Lock, User, AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { UserSummary } from '../../types';

interface InviteRegisterViewProps {
  token: string;
  onRegisterSuccess: (token: string, user: any) => void;
  onCancel: () => void;
}

export const InviteRegisterView: React.FC<InviteRegisterViewProps> = ({
  token,
  onRegisterSuccess,
  onCancel,
}) => {
  const [loading, setLoading] = useState(true);
  const [valid, setValid] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inviteInfo, setInviteInfo] = useState<{
    note?: string;
    targetRole?: string;
    creator?: { username: string; displayName: string };
    expiresAt?: string;
  } | null>(null);

  // Form states
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    checkInvite();
  }, [token]);

  const checkInvite = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/auth/invite-info/${encodeURIComponent(token)}`);
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setValid(false);
        setError(data.error || 'Ссылка приглашения недействительна или срок её действия истек');
      } else {
        setValid(true);
        setInviteInfo(data);
      }
    } catch (err: any) {
      setValid(false);
      setError('Не удалось связаться с сервером для проверки приглашения');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanUser = username.trim().toLowerCase();
    if (cleanUser.length < 3) {
      setFormError('Логин должен содержать минимум 3 символа (буквы, цифры)');
      return;
    }

    if (password.length < 6) {
      setFormError('Пароль должен быть длиной не менее 6 символов');
      return;
    }

    if (password !== confirmPassword) {
      setFormError('Введенные пароли не совпадают');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/auth/register-invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          username: cleanUser,
          displayName: displayName.trim() || cleanUser,
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Не удалось зарегистрироваться');
      }

      // Successful registration & auto-login
      onRegisterSuccess(data.token, data.user);
    } catch (err: any) {
      setFormError(err.message || 'Ошибка регистрации');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-[#fafafa] flex items-center justify-center p-4 sm:p-6 select-none relative overflow-hidden">
      {/* Background aesthetic glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[500px] h-[300px] bg-[#f27d26]/10 blur-[120px] rounded-full pointer-events-none" />

      <div className="w-full max-w-md relative z-10 bg-[#121216] border border-[#27272a] rounded-2xl p-6 sm:p-8 shadow-2xl backdrop-blur-xl">
        {/* Brand Icon Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 bg-[#f27d26] rounded-xl flex items-center justify-center text-white shadow-lg mb-3">
            <Radio className="w-6 h-6 stroke-[2.5]" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-white">
            AuraCloud Music Hub
          </h1>
          <p className="text-xs text-[#a1a1aa] mt-1">
            Персональное защищенное медиа-облако
          </p>
        </div>

        {loading ? (
          <div className="py-12 text-center space-y-3">
            <div className="w-8 h-8 border-2 border-[#f27d26] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-[#a1a1aa]">Проверка персонального приглашения...</p>
          </div>
        ) : !valid ? (
          <div className="space-y-5 text-center py-4">
            <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/30 text-red-400 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-white">Приглашение недоступно</h2>
              <p className="text-xs text-[#a1a1aa] leading-relaxed">
                {error || 'Ссылка приглашения недействительна, была отозвана или уже использована.'}
              </p>
            </div>
            <div className="p-3 bg-[#18181b] rounded-xl border border-[#27272a] text-[11px] text-[#71717a] text-left">
              <span className="font-semibold text-[#a1a1aa]">Защита доступа:</span> регистрация в системе открыта только по действующим индивидуальным ссылкам-приглашениям от администратора.
            </div>
            <button
              onClick={onCancel}
              className="w-full py-2.5 px-4 rounded-xl bg-[#27272a] hover:bg-[#3f3f46] text-white text-xs font-semibold transition-colors"
            >
              Перейти на главную страницу
            </button>
          </div>
        ) : (
          <div>
            {/* Invite Banner */}
            <div className="mb-6 p-3.5 bg-[#18181b] border border-[#27272a] rounded-xl flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
              <div className="text-xs space-y-1 text-left">
                <div className="font-semibold text-emerald-400 flex items-center gap-1.5">
                  Приглашение подтверждено
                </div>
                <div className="text-[#a1a1aa]">
                  Кем выдано:{' '}
                  <span className="text-white font-medium">
                    {inviteInfo?.creator?.displayName || 'Администратор'}
                  </span>
                </div>
                {inviteInfo?.note && (
                  <div className="text-[#71717a] italic">«{inviteInfo.note}»</div>
                )}
              </div>
            </div>

            {formError && (
              <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-400 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#a1a1aa] mb-1.5">
                  Логин учетной записи <span className="text-red-400">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#52525b] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="ivan_petrov"
                    className="w-full bg-[#09090b] border border-[#27272a] rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-[#52525b] focus:outline-none focus:border-[#f27d26] transition-colors"
                  />
                </div>
                <p className="text-[10px] text-[#52525b] mt-1">
                  Используется для входа в систему (латинские буквы, цифры, _)
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#a1a1aa] mb-1.5">
                  Ваше отображаемое имя
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Иван Петров"
                  className="w-full bg-[#09090b] border border-[#27272a] rounded-xl px-4 py-2.5 text-sm text-white placeholder-[#52525b] focus:outline-none focus:border-[#f27d26] transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#a1a1aa] mb-1.5">
                  Пароль <span className="text-red-400">*</span>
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
                  Подтверждение пароля <span className="text-red-400">*</span>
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

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 px-4 rounded-xl bg-[#f27d26] hover:bg-[#d96c1d] disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-lg shadow-[#f27d26]/20 cursor-pointer"
                >
                  {submitting ? (
                    <span className="flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Создание аккаунта...
                    </span>
                  ) : (
                    <>
                      <span>Зарегистрироваться и войти</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>

            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={onCancel}
                className="text-xs text-[#71717a] hover:text-[#a1a1aa] transition-colors"
              >
                Отмена и переход ко входу
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
