import { FormEvent } from 'react';
import { Check, CheckCircle2, Copy, UserPlus } from 'lucide-react';
import { InviteToken } from '../../types';
interface AdminInviteGeneratorProps {
  inviteNote: string; targetRole: 'user' | 'admin'; expiresDays: string; generatingInvite: boolean;
  newlyCreatedInvite: InviteToken | null; copiedId: string | null;
  onInviteNoteChange: (value: string) => void; onTargetRoleChange: (value: 'user' | 'admin') => void;
  onExpiresDaysChange: (value: string) => void; onCreateInvite: (event: FormEvent) => void; onCopy: (text: string, id: string) => void;
}
export function AdminInviteGenerator(props: AdminInviteGeneratorProps) {
  const { inviteNote, targetRole, expiresDays, generatingInvite, newlyCreatedInvite, copiedId, onInviteNoteChange, onTargetRoleChange, onExpiresDaysChange, onCreateInvite, onCopy } = props;
  return (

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

        <form onSubmit={onCreateInvite} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[#a1a1aa] mb-1.5">
              Примечание (для кого инвайт)
            </label>
            <input
              type="text"
              value={inviteNote}
              onChange={(e) => onInviteNoteChange(e.target.value)}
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
              onChange={(e) => onTargetRoleChange(e.target.value as 'user' | 'admin')}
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
              onChange={(e) => onExpiresDaysChange(e.target.value)}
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
                onClick={() => onCopy(newlyCreatedInvite.inviteUrl!, 'new-invite')}
                className="px-4 py-2 bg-[#27272a] hover:bg-[#3f3f46] text-white rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors"
              >
                {copiedId === 'new-invite' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{copiedId === 'new-invite' ? 'Скопировано' : 'Копировать'}</span>
              </button>
            </div>
          </div>
        )}
      </div>


  );
}
