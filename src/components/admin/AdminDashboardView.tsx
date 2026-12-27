import React, { useState, useEffect } from 'react';
import { AdminUsersTable } from './AdminUsersTable';
import { AdminInvitesTable } from './AdminInvitesTable';
import { AdminInviteGenerator } from './AdminInviteGenerator';
import { AdminSummaryCards } from './AdminSummaryCards';
import { AdminPasswordModal } from './AdminPasswordModal';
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
  currentUser: User | null;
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

      <AdminSummaryCards totalUsers={users.length} activeUsers={activeUsersCount} pendingInvites={pendingInvitesCount} trackCount={users.reduce((count, user) => count + (user.tracksCount || 0), 0)} />

      <AdminInviteGenerator inviteNote={inviteNote} targetRole={targetRole} expiresDays={expiresDays} generatingInvite={generatingInvite} newlyCreatedInvite={newlyCreatedInvite} copiedId={copiedId} onInviteNoteChange={setInviteNote} onTargetRoleChange={setTargetRole} onExpiresDaysChange={setExpiresDays} onCreateInvite={handleCreateInvite} onCopy={handleCopy} />

      <AdminUsersTable users={users} currentUser={currentUser} onResetPassword={handleGenerateResetLink} onSetPassword={(user) => { setPasswordModalUser(user); setNewDirectPassword(''); }} onToggleActive={handleToggleActive} />

      <AdminInvitesTable invites={invites} copiedId={copiedId} onCopy={handleCopy} onDelete={handleDeleteInvite} />

      <AdminPasswordModal user={passwordModalUser} password={newDirectPassword} isSaving={savingPassword} onPasswordChange={setNewDirectPassword} onSubmit={handleDirectPasswordSubmit} onClose={() => setPasswordModalUser(null)} />
    </div>
  );
};
