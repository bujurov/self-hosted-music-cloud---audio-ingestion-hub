interface AdminSummaryCardsProps { totalUsers: number; activeUsers: number; pendingInvites: number; trackCount: number }
export function AdminSummaryCards({ totalUsers, activeUsers, pendingInvites, trackCount }: AdminSummaryCardsProps) {
  return (

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#121216] border border-[#27272a] p-4 rounded-xl">
          <div className="text-[11px] uppercase tracking-wider text-[#71717a] font-semibold flex items-center gap-2">
            <Users className="w-4 h-4 text-[#f27d26]" />
            Всего пользователей
          </div>
          <div className="text-2xl font-bold text-white mt-2 font-mono">{totalUsers}</div>
          <div className="text-[10px] text-[#52525b] mt-1">В базе SQLite Prisma</div>
        </div>

        <div className="bg-[#121216] border border-[#27272a] p-4 rounded-xl">
          <div className="text-[11px] uppercase tracking-wider text-[#71717a] font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Активных аккаунтов
          </div>
          <div className="text-2xl font-bold text-emerald-400 mt-2 font-mono">{activeUsers}</div>
          <div className="text-[10px] text-[#52525b] mt-1">С правом входа</div>
        </div>

        <div className="bg-[#121216] border border-[#27272a] p-4 rounded-xl">
          <div className="text-[11px] uppercase tracking-wider text-[#71717a] font-semibold flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-sky-400" />
            Ожидает регистрации
          </div>
          <div className="text-2xl font-bold text-sky-400 mt-2 font-mono">{pendingInvites}</div>
          <div className="text-[10px] text-[#52525b] mt-1">Активных инвайтов</div>
        </div>

        <div className="bg-[#121216] border border-[#27272a] p-4 rounded-xl">
          <div className="text-[11px] uppercase tracking-wider text-[#71717a] font-semibold flex items-center gap-2">
            <Music className="w-4 h-4 text-amber-400" />
            Треков пользователей
          </div>
          <div className="text-2xl font-bold text-amber-400 mt-2 font-mono">
            {trackCount}
          </div>
          <div className="text-[10px] text-[#52525b] mt-1">С привязкой к авторам</div>
        </div>
      </div>


  );
}
import { CheckCircle2, Music, UserPlus, Users } from 'lucide-react';

