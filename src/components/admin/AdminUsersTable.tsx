import { Ban, KeyRound, Lock } from 'lucide-react';
import { User } from '../../types';
interface AdminUsersTableProps { users: User[]; currentUser: User | null; onResetPassword: (user: User) => void; onSetPassword: (user: User) => void; onToggleActive: (user: User) => void }
export function AdminUsersTable({ users, currentUser, onResetPassword, onSetPassword, onToggleActive }: AdminUsersTableProps) {
  return (
      <div className="bg-[#121216] border border-[#27272a] rounded-2xl overflow-hidden shadow-sm">
        <div className="p-5 border-b border-[#27272a] flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white">User accounts</h2>
            <p className="text-xs text-[#a1a1aa]">
              Registered users, access status, and account actions
            </p>
          </div>
          <span className="text-xs font-mono bg-[#18181b] px-3 py-1 rounded-lg border border-[#27272a] text-[#a1a1aa]">
            Total: {users.length}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#27272a] bg-[#18181b]/50 text-[11px] uppercase tracking-wider text-[#71717a]">
                <th className="py-3 px-5 font-semibold">User</th>
                <th className="py-3 px-4 font-semibold">Role</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Tracks uploaded</th>
                <th className="py-3 px-4 font-semibold">Joined</th>
                <th className="py-3 px-5 font-semibold text-right">Admin actions</th>
              </tr>
            </thead>
            <tbody className="text-xs divide-y divide-[#1e1e2e]">
              {users.map((u) => {
                const isSelf = u.id === currentUser?.id;
                return (
                  <tr key={u.id} className="hover:bg-[#18181b]/60 transition-colors">
                    {/* User info */}
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-3">
                        <img
                          src={u.avatarUrl || `https://api.dicebear.com/7.x/bottts/svg?seed=${u.username}`}
                          alt={u.username}
                          className="w-9 h-9 rounded-full bg-[#18181b] border border-[#27272a] object-cover flex-shrink-0"
                          referrerPolicy="no-referrer"
                        />
                        <div>
                          <div className="font-semibold text-white flex items-center gap-1.5">
                            <span>{u.displayName}</span>
                            {isSelf && (
                              <span className="text-[10px] text-[#f27d26] bg-[#f27d26]/10 px-1.5 py-0.2 rounded font-normal">
                                (You)
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#71717a] font-mono">@{u.username}</div>
                        </div>
                      </div>
                    </td>

                    {/* Role */}
                    <td className="py-3 px-4">
                      {u.role === 'admin' ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#f27d26]/10 text-[#f27d26] border border-[#f27d26]/30">
                          Admin
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold text-[#a1a1aa] bg-[#27272a]">
                          User
                        </span>
                      )}
                    </td>

                    {/* Status */}
                    <td className="py-3 px-4">
                      {u.isActive ? (
                        <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                          Active
                        </span>
                      ) : (
                        <span className="flex items-center gap-1.5 text-red-400 font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                          Blocked
                        </span>
                      )}
                    </td>

                    {/* Tracks count */}
                    <td className="py-3 px-4 font-mono text-white">
                      {u.tracksCount !== undefined ? u.tracksCount : 0}
                    </td>

                    {/* Date */}
                    <td className="py-3 px-4 text-[#71717a] font-mono text-[11px]">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {/* Reset password link */}
                        <button
                          onClick={() => onResetPassword(u)}
                          title="Create and copy a one-time password reset link"
                          className="px-2.5 py-1.5 bg-[#18181b] hover:bg-[#27272a] text-[#a1a1aa] hover:text-white rounded-lg border border-[#27272a] text-[11px] flex items-center gap-1 transition-colors"
                        >
                          <KeyRound className="w-3.5 h-3.5 text-[#f27d26]" />
                          <span>Reset link</span>
                        </button>

                        {/* Set password directly */}
                        <button
                          onClick={() => onSetPassword(u)}
                          title="Set a new user password"
                          className="px-2.5 py-1.5 bg-[#18181b] hover:bg-[#27272a] text-[#a1a1aa] hover:text-white rounded-lg border border-[#27272a] text-[11px] flex items-center gap-1 transition-colors"
                        >
                          <Lock className="w-3.5 h-3.5 text-sky-400" />
                          <span>Set password</span>
                        </button>

                        {/* Block / Unblock */}
                        {!isSelf && (
                          <button
                            onClick={() => onToggleActive(u)}
                            title={u.isActive ? 'Block access' : 'Unblock access'}
                            className={`p-1.5 rounded-lg border transition-colors ${
                              u.isActive
                                ? 'border-red-500/30 text-red-400 hover:bg-red-500/10'
                                : 'border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10'
                            }`}
                          >
                            <Ban className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>


  );
}
