import { FormEvent } from 'react';
import { User } from '../../types';
interface AdminPasswordModalProps { user: User | null; password: string; isSaving: boolean; onPasswordChange: (value: string) => void; onSubmit: (event: FormEvent) => void; onClose: () => void }
export function AdminPasswordModal({ user, password, isSaving, onPasswordChange, onSubmit, onClose }: AdminPasswordModalProps) {
  return (
    <>
      {user && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#121216] border border-[#27272a] rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-base font-bold text-white mb-1">
              Установить новый пароль
            </h3>
            <p className="text-xs text-[#a1a1aa] mb-4">
              Пользователь: <span className="text-white font-semibold">{user.displayName} (@{user.username})</span>
            </p>

            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <label className="block text-xs text-[#a1a1aa] mb-1.5">Новый пароль</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => onPasswordChange(e.target.value)}
                  placeholder="Минимум 6 знаков"
                  className="w-full bg-[#09090b] border border-[#27272a] rounded-xl px-4 py-2.5 text-xs text-white placeholder-[#52525b] focus:outline-none focus:border-[#f27d26]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => onClose()}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#a1a1aa] hover:text-white bg-[#18181b] hover:bg-[#27272a] transition-colors"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[#f27d26] hover:bg-[#d96c1d] transition-colors shadow-sm"
                >
                  {isSaving ? 'Сохранение...' : 'Сохранить пароль'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </>
  );
}
