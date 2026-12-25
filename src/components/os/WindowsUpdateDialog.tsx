import { RefreshCw, ShieldAlert } from 'lucide-react';
import { playSubtleClick } from '../../audio/osSounds';
import { useGameStore } from '../../store/gameStore';
import { WindowsLogoIcon } from './AppIcon';

const MAX_COUNTDOWN_SEC = 25;

export function WindowsUpdateDialog() {
  const hazard = useGameStore((s) => s.sim.hazard);
  const dismissHazard = useGameStore((s) => s.dismissHazard);

  if (hazard.kind !== 'windows_update') {
    return null;
  }

  const secondsLeft = Math.max(0, Math.ceil(hazard.secondsLeft));
  const progressPct = Math.max(0, Math.min(100, (hazard.secondsLeft / MAX_COUNTDOWN_SEC) * 100));

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="windows-update-title"
      className="fixed inset-0 z-[960] flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-[1px]"
    >
      <div className="win11-window-shadow w-full max-w-[460px] overflow-hidden rounded-lg border border-slate-300 bg-white text-slate-900">
        <div className="flex items-center gap-2 border-b border-slate-200 bg-[#F3F4F6] px-4 py-2.5">
          <WindowsLogoIcon size={15} />
          <span className="text-xs font-semibold text-slate-700">
            Windows Update • Corporate IT Policy
          </span>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-50 text-[#0078D4] ring-1 ring-sky-200">
              <RefreshCw className="h-4 w-4" />
            </div>
            <div>
              <h2 id="windows-update-title" className="text-base font-semibold leading-snug text-slate-900">
                Your organization requires a restart to finish installing security updates
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Cumulative Update KB5048667 for Windows 11 Enterprise is staged. Save active work
                immediately or postpone the restart window to avoid interrupting your shift.
              </p>
            </div>
          </div>

          <div className="rounded-md border border-amber-200 bg-amber-50/80 p-3">
            <div className="flex items-center justify-between text-xs font-medium text-amber-900">
              <span className="inline-flex items-center gap-1.5">
                <ShieldAlert className="h-3.5 w-3.5 text-amber-700" />
                <span>Automatic restart scheduled</span>
              </span>
              <span className="font-mono font-semibold tabular-nums">{secondsLeft}s remaining</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-amber-200/80">
              <div
                className="h-full bg-[#D83B01] transition-all duration-150"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 pt-4">
            <span className="text-[11px] text-slate-500">
              Postponed today: {hazard.postponedCount}
            </span>
            <button
              type="button"
              onClick={() => {
                playSubtleClick();
                dismissHazard();
              }}
              className="rounded-md bg-[#0078D4] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#106EBE] active:bg-[#005A9E]"
            >
              Postpone 1 hour
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
