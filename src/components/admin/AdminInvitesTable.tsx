import { Ban, Check, CheckCircle2, Copy, Trash2 } from 'lucide-react';
import { InviteToken } from '../../types';
interface AdminInvitesTableProps { invites: InviteToken[]; copiedId: string | null; onCopy: (text: string, id: string) => void; onDelete: (inviteId: string) => void }
export function AdminInvitesTable({ invites, copiedId, onCopy, onDelete }: AdminInvitesTableProps) {
  return (
      <div className="bg-[#121216] border border-[#27272a] rounded-2xl overflow-hidden shadow-sm">
        <div className="p-5 border-b border-[#27272a] flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white">Выданные ссылки-приглашения</h2>
            <p className="text-xs text-[#a1a1aa]">
              История созданных токенов для регистрации новых пользователей
            </p>
          </div>
          <span className="text-xs font-mono bg-[#18181b] px-3 py-1 rounded-lg border border-[#27272a] text-[#a1a1aa]">
            Всего: {invites.length}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#27272a] bg-[#18181b]/50 text-[11px] uppercase tracking-wider text-[#71717a]">
                <th className="py-3 px-5 font-semibold">Ссылка / Токен</th>
                <th className="py-3 px-4 font-semibold">Примечание</th>
                <th className="py-3 px-4 font-semibold">Роль</th>
                <th className="py-3 px-4 font-semibold">Статус</th>
                <th className="py-3 px-4 font-semibold">Действует до</th>
                <th className="py-3 px-5 font-semibold text-right">Действия</th>
              </tr>
            </thead>
            <tbody className="text-xs divide-y divide-[#1e1e2e]">
              {invites.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-[#71717a] italic">
                    Приглашений пока нет. Создайте первое выше.
                  </td>
                </tr>
              ) : (
                invites.map((inv) => {
                  const isExpired = new Date(inv.expiresAt).getTime() < Date.now();
                  const isUsed = inv.isUsed;

                  return (
                    <tr key={inv.id} className="hover:bg-[#18181b]/60 transition-colors">
                      <td className="py-3 px-5 font-mono text-[11px]">
                        <span className="text-[#a1a1aa] truncate block max-w-[200px]">{inv.token}</span>
                      </td>

                      <td className="py-3 px-4 text-white font-medium">
                        {inv.note || <span className="text-[#52525b] italic">—</span>}
                      </td>

                      <td className="py-3 px-4">
                        <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-[#27272a] text-[#a1a1aa]">
                          {inv.targetRole}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        {isUsed ? (
                          <span className="text-xs text-sky-400 flex items-center gap-1 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Использован
                          </span>
                        ) : isExpired ? (
                          <span className="text-xs text-[#71717a] flex items-center gap-1">
                            <Ban className="w-3.5 h-3.5" />
                            Истек
                          </span>
                        ) : (
                          <span className="text-xs text-emerald-400 flex items-center gap-1 font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            Ожидает входа
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 font-mono text-[#71717a] text-[11px]">
                        {new Date(inv.expiresAt).toLocaleDateString()}
                      </td>

                      <td className="py-3 px-5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {inv.inviteUrl && !isUsed && !isExpired && (
                            <button
                              onClick={() => onCopy(inv.inviteUrl!, inv.id)}
                              className="p-1.5 rounded-lg border border-[#27272a] text-[#a1a1aa] hover:text-white hover:bg-[#27272a] transition-colors"
                              title="Копировать ссылку"
                            >
                              {copiedId === inv.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                          <button
                            onClick={() => onDelete(inv.id)}
                            className="p-1.5 rounded-lg border border-red-500/20 text-red-400 hover:bg-red-500/10 transition-colors"
                            title="Отозвать приглашение"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>


  );
}
