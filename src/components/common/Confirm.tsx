import { AlertTriangle, Info } from 'lucide-react';

interface ConfirmProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'info';
  onConfirm: () => void;
  onCancel: () => void;
}

export function Confirm({ open, title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', tone = 'danger', onConfirm, onCancel }: ConfirmProps) {
  if (!open) return null;
  const Icon = tone === 'danger' ? AlertTriangle : Info;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel(); }}>
      <section role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-message" className="w-full max-w-md rounded-xl border border-[#27272a] bg-[#18181b] p-5 shadow-2xl">
        <div className="flex items-start gap-3">
          <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone === 'danger' ? 'bg-red-500/10 text-red-400' : 'bg-[#f27d26]/10 text-[#f27d26]'}`}><Icon className="h-4 w-4" /></span>
          <div className="min-w-0 flex-1">
            <h2 id="confirm-title" className="text-sm font-semibold text-[#fafafa]">{title}</h2>
            <p id="confirm-message" className="mt-1.5 text-xs leading-relaxed text-[#a1a1aa]">{message}</p>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          {tone === 'danger' && <button type="button" onClick={onCancel} className="rounded-md border border-[#3f3f46] px-3 py-2 text-xs font-medium text-[#a1a1aa] hover:bg-[#27272a] hover:text-white">{cancelLabel}</button>}
          <button type="button" autoFocus onClick={tone === 'info' ? onCancel : onConfirm} className={`rounded-md px-3 py-2 text-xs font-semibold text-white ${tone === 'danger' ? 'bg-red-500 hover:bg-red-600' : 'bg-[#f27d26] hover:bg-[#d96c1d]'}`}>{tone === 'info' ? 'Got it' : confirmLabel}</button>
        </div>
      </section>
    </div>
  );
}
