import { useEffect } from 'react';
import { X } from 'lucide-react';
import { APP_REGISTRY } from '../../domain/types';
import { useDesktopStore } from '../../store/desktopStore';
import { AppIcon } from './AppIcon';

const TOAST_TTL_MS = 5500;

export function ToastStack() {
  const toasts = useDesktopStore((s) => s.toasts);
  const dismissToast = useDesktopStore((s) => s.dismissToast);
  const focusApp = useDesktopStore((s) => s.focusApp);

  useEffect(() => {
    if (toasts.length === 0) {
      return;
    }
    const timer = window.setInterval(() => {
      const now = Date.now();
      const current = useDesktopStore.getState().toasts;
      for (const toast of current) {
        if (now - toast.createdAtMs >= TOAST_TTL_MS) {
          useDesktopStore.getState().dismissToast(toast.id);
        }
      }
    }, 350);
    return () => window.clearInterval(timer);
  }, [toasts.length]);

  if (toasts.length === 0) {
    return null;
  }

  return (
    <aside
      aria-label="System notifications"
      className="pointer-events-none fixed right-3 bottom-14 z-[950] flex w-80 flex-col gap-2"
    >
      {toasts.map((toast) => {
        const appLabel =
          toast.app === 'system' ? 'Windows Security' : APP_REGISTRY[toast.app].title;
        const isHigh = toast.urgency === 'high';
        return (
          <div
            key={toast.id}
            role="status"
            onClick={() => {
              if (toast.app !== 'system') {
                focusApp(toast.app);
              }
              dismissToast(toast.id);
            }}
            className={`win11-acrylic-card win11-window-shadow pointer-events-auto flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-300/90 border-l-4 p-3 text-left transition-colors hover:bg-white ${
              isHigh ? 'border-l-[#D83B01]' : 'border-l-[#0078D4]'
            }`}
          >
            <div className="mt-0.5 shrink-0">
              <AppIcon app={toast.app} size={18} />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  {appLabel}
                </span>
                <button
                  type="button"
                  aria-label="Dismiss notification"
                  onClick={(e) => {
                    e.stopPropagation();
                    dismissToast(toast.id);
                  }}
                  className="rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-200/80 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="truncate text-xs font-semibold text-slate-900">{toast.title}</div>
              <div className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-600">
                {toast.body}
              </div>
            </div>
          </div>
        );
      })}
    </aside>
  );
}
