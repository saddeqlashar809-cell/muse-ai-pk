import { X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function Toasts() {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`flex items-start justify-between gap-3 px-4 py-3 rounded-xl border text-xs shadow-lg backdrop-blur-md ${
            t.kind === 'error'
              ? 'bg-red-950/95 border-red-500/40 text-red-100'
              : t.kind === 'success'
                ? 'bg-emerald-950/95 border-emerald-500/40 text-emerald-100'
                : 'bg-slate-900/95 border-slate-700 text-slate-100'
          }`}
        >
          <span className="leading-relaxed">{t.text}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => dismissToast(t.id)}
            className="text-slate-400 hover:text-white cursor-pointer shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
