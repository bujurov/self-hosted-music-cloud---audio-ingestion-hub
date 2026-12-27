import React, { useState, useEffect } from 'react';
import { AdminUsersTable } from './AdminUsersTable';
import { AdminInvitesTable } from './AdminInvitesTable';
import {
  Users,
  UserPlus,
  ShieldAlert,
  KeyRound,
  Copy,
  Check,
  Ban,
  CheckCircle2,
  Trash2,
  Music,
  ExternalLink,
  Lock,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { User, InviteToken } from '../../types';

interface AdminDashboardViewProps {
  authToken: string;
  currentUser: any;
  showToast: (msg: string) => void;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  authToken,
  currentUser,
  showToast,
}) => {
  const [users, setUsers] = useState<User[]>([]);
  const [invites, setInvites] = useState<InviteToken[]>([]);
  const [loading, setLoading] = useState(true);

  // Invite generation state
  const [inviteNote, setInviteNote] = useState('');
  const [targetRole, setTargetRole] = useState<'user' | 'admin'>('user');
  const [expiresDays, setExpiresDays] = useState('7');
  const [generatingInvite, setGeneratingInvite] = useState(false);
  const [newlyCreatedInvite, setNewlyCreatedInvite] = useState<InviteToken | null>(null);

  // Set password modal state
  const [passwordModalUser, setPasswordModalUser] = useState<User | null>(null);
  const [newDirectPassword, setNewDirectPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Copied state
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, [authToken]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [usersRes, invitesRes] = await Promise.all([
        fetch('/api/v1/admin/users', {
          headers: { Authorization: `Bearer ${authToken}` },
        }),
        fetch('/api/v1/admin/invites', {
          headers: { Authorization: `Bearer ${authToken}` },
        }),
      ]);

      if (usersRes.ok) {
        const usersData = await usersRes.json();
        setUsers(usersData.users || []);
      }

      if (invitesRes.ok) {
        const invitesData = await invitesRes.json();
        setInvites(invitesData.invites || []);
      }
    } catch (e) {
      console.error(e);
      showToast('Ошибка загрузки данных админ-панели');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneratingInvite(true);
    try {
      const res = await fetch('/api/v1/admin/invites', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          note: inviteNote,
          targetRole,
          expiresInDays: parseInt(expiresDays, 10),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Не удалось создать приглашение');

      setNewlyCreatedInvite(data.invite);
      setInviteNote('');
      showToast('Приглашение успешно создано!');
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Ошибка создания приглашения');
    } finally {
      setGeneratingInvite(false);
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    showToast('Ссылка скопирована в буфер обмена');
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleToggleActive = async (user: User) => {
    try {
      const res = await fetch(`/api/v1/admin/users/${user.id}/toggle-active`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ошибка');

      showToast(data.isActive ? `Пользователь ${user.username} разблокирован` : `Пользователь ${user.username} заблокирован`);
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Не удалось изменить статус');
    }
  };

  const handleGenerateResetLink = async (user: User) => {
    try {
      const res = await fetch(`/api/v1/admin/users/${user.id}/reset-link`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ошибка генерации ссылки');

      if (data.resetUrl) {
        navigator.clipboard.writeText(data.resetUrl);
        showToast(`Ссылка сброса пароля для ${user.username} скопирована!`);
      }
    } catch (err: any) {
      showToast(err.message || 'Ошибка генерации ссылки сброса');
    }
  };

  const handleDirectPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordModalUser || !newDirectPassword) return;

    setSavingPassword(true);
    try {
      const res = await fetch(`/api/v1/admin/users/${passwordModalUser.id}/set-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ password: newDirectPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ошибка');

      showToast(`Пароль для ${passwordModalUser.username} успешно обновлен`);
      setPasswordModalUser(null);
      setNewDirectPassword('');
    } catch (err: any) {
      showToast(err.message || 'Ошибка изменения пароля');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteInvite = async (inviteId: string) => {
    try {
      const res = await fetch(`/api/v1/admin/invites/${inviteId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) throw new Error('Ошибка удаления');
      showToast('Приглашение отозвано');
      loadData();
    } catch {
      showToast('Не удалось отозвать приглашение');
    }
  };

  const activeUsersCount = users.filter((u) => u.isActive).length;
  const pendingInvitesCount = invites.filter(
    (i) => !i.isUsed && new Date(i.expiresAt).getTime() > Date.now()
  ).length;

  return (
    <div className="space-y-8 select-none">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white flex items-center gap-3">
            <span>Управление доступом</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#f27d26]/10 text-[#f27d26] border border-[#f27d26]/30 font-semibold uppercase tracking-wider">
              Admin Area
            </span>
          </h1>
          <p className="text-xs text-[#a1a1aa] mt-1">
            Контроль пользователей, закрытая регистрация по инвайтам и сброс паролей
          </p>
        </div>

        <button
          onClick={loadData}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#18181b] hover:bg-[#27272a] border border-[#27272a] text-xs font-medium text-white transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Обновить данные</span>
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#121216] border border-[#27272a] p-4 rounded-xl">
          <div className="text-[11px] uppercase tracking-wider text-[#71717a] font-semibold flex items-center gap-2">
            <Users className="w-4 h-4 text-[#f27d26]" />
            Всего пользователей
          </div>
          <div className="text-2xl font-bold text-white mt-2 font-mono">{users.length}</div>
          <div className="text-[10px] text-[#52525b] mt-1">В базе SQLite Prisma</div>
        </div>

        <div className="bg-[#121216] border border-[#27272a] p-4 rounded-xl">
          <div className="text-[11px] uppercase tracking-wider text-[#71717a] font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Активных аккаунтов
          </div>
          <div className="text-2xl font-bold text-emerald-400 mt-2 font-mono">{activeUsersCount}</div>
          <div className="text-[10px] text-[#52525b] mt-1">С правом входа</div>
        </div>

        <div className="bg-[#121216] border border-[#27272a] p-4 rounded-xl">
          <div className="text-[11px] uppercase tracking-wider text-[#71717a] font-semibold flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-sky-400" />
            Ожидает регистрации
          </div>
          <div className="text-2xl font-bold text-sky-400 mt-2 font-mono">{pendingInvitesCount}</div>
          <div className="text-[10px] text-[#52525b] mt-1">Активных инвайтов</div>
        </div>

        <div className="bg-[#121216] border border-[#27272a] p-4 rounded-xl">
          <div className="text-[11px] uppercase tracking-wider text-[#71717a] font-semibold flex items-center gap-2">
            <Music className="w-4 h-4 text-amber-400" />
            Треков пользователей
          </div>
          <div className="text-2xl font-bold text-amber-400 mt-2 font-mono">
            {users.reduce((acc, u) => acc + (u.tracksCount || 0), 0)}
          </div>
          <div className="text-[10px] text-[#52525b] mt-1">С привязкой к авторам</div>
        </div>
      </div>

      {/* Invite Generator Card */}
      <div className="bg-[#121216] border border-[#27272a] rounded-2xl p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-8 h-8 rounded-lg bg-[#f27d26] flex items-center justify-center text-white">
            <UserPlus className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">
              Создать персональную ссылку-приглашение
            </h2>
            <p className="text-xs text-[#a1a1aa]">
              Только по этой ссылке пользователь сможет зарегистрировать свой аккаунт
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateInvite} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[#a1a1aa] mb-1.5">
              Примечание (для кого инвайт)
            </label>
            <input
              type="text"
              value={inviteNote}
              onChange={(e) => setInviteNote(e.target.value)}
              placeholder="Например: Звукорежиссер Иван, коллега по студии"
              className="w-full bg-[#09090b] border border-[#27272a] rounded-xl px-4 py-2.5 text-xs text-white placeholder-[#52525b] focus:outline-none focus:border-[#f27d26] transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#a1a1aa] mb-1.5">
              Роль аккаунта
            </label>
            <select
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value as any)}
              className="w-full bg-[#09090b] border border-[#27272a] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#f27d26] transition-colors"
            >
              <option value="user">Пользователь (User)</option>
              <option value="admin">Администратор (Admin)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#a1a1aa] mb-1.5">
              Срок действия ссылки
            </label>
            <select
              value={expiresDays}
              onChange={(e) => setExpiresDays(e.target.value)}
              className="w-full bg-[#09090b] border border-[#27272a] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#f27d26] transition-colors"
            >
              <option value="1">1 день (24 часа)</option>
              <option value="3">3 дня</option>
              <option value="7">7 дней (рекомендуется)</option>
              <option value="30">30 дней</option>
            </select>
          </div>

          <div className="md:col-span-4 flex justify-end pt-2">
            <button
              type="submit"
              disabled={generatingInvite}
              className="py-2.5 px-5 rounded-xl bg-[#f27d26] hover:bg-[#d96c1d] disabled:opacity-50 text-white font-semibold text-xs flex items-center gap-2 transition-colors cursor-pointer shadow-md"
            >
              <UserPlus className="w-4 h-4" />
              <span>{generatingInvite ? 'Генерация ссылки...' : 'Сгенерировать ссылку'}</span>
            </button>
          </div>
        </form>

        {/* Display newly created invite */}
        {newlyCreatedInvite && newlyCreatedInvite.inviteUrl && (
          <div className="mt-5 p-4 bg-[#18181b] border border-emerald-500/30 rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                Ссылка создана и готова к отправке:
              </span>
              <span className="text-[10px] text-[#71717a]">
                Действует до {new Date(newlyCreatedInvite.expiresAt).toLocaleDateString()}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={newlyCreatedInvite.inviteUrl}
                className="flex-1 bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-2 text-xs font-mono text-[#a1a1aa] select-all"
              />
              <button
                onClick={() => handleCopy(newlyCreatedInvite.inviteUrl!, 'new-invite')}
                className="px-4 py-2 bg-[#27272a] hover:bg-[#3f3f46] text-white rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors"
              >
                {copiedId === 'new-invite' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{copiedId === 'new-invite' ? 'Скопировано' : 'Копировать'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      <AdminUsersTable users={users} currentUser={currentUser} onResetPassword={handleGenerateResetLink} onSetPassword={(user) => { setPasswordModalUser(user); setNewDirectPassword(''); }} onToggleActive={handleToggleActive} />

      <AdminInvitesTable invites={invites} copiedId={copiedId} onCopy={handleCopy} onDelete={handleDeleteInvite} />

      {/* Direct Set Password Modal */}
      {passwordModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#121216] border border-[#27272a] rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-base font-bold text-white mb-1">
              Установить новый пароль
            </h3>
            <p className="text-xs text-[#a1a1aa] mb-4">
              Пользователь: <span className="text-white font-semibold">{passwordModalUser.displayName} (@{passwordModalUser.username})</span>
            </p>

            <form onSubmit={handleDirectPasswordSubmit} className="space-y-4">
              <div>
                <label className="block text-xs text-[#a1a1aa] mb-1.5">Новый пароль</label>
                <input
                  type="password"
                  required
                  value={newDirectPassword}
                  onChange={(e) => setNewDirectPassword(e.target.value)}
                  placeholder="Минимум 6 знаков"
                  className="w-full bg-[#09090b] border border-[#27272a] rounded-xl px-4 py-2.5 text-xs text-white placeholder-[#52525b] focus:outline-none focus:border-[#f27d26]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPasswordModalUser(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#a1a1aa] hover:text-white bg-[#18181b] hover:bg-[#27272a] transition-colors"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[#f27d26] hover:bg-[#d96c1d] transition-colors shadow-sm"
                >
                  {savingPassword ? 'Сохранение...' : 'Сохранить пароль'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
