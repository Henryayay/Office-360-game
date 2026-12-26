import { Coffee, Users, WifiOff } from 'lucide-react';
import { playSubtleClick } from '../../audio/osSounds';
import { getToolEarnableCharges } from '../../engine/simulation';
import { useGameStore } from '../../store/gameStore';

const SURPRISE_META = {
  coffee_run: {
    headerLabel: 'Workplace Lounge • Break Request',
    maxSeconds: 24,
    barColor: '#107C41',
    iconBg: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  },
  intern_relief: {
    headerLabel: 'Team Bandwidth • Peer Support',
    maxSeconds: 24,
    barColor: '#0078D4',
    iconBg: 'bg-sky-50 text-[#0078D4] ring-1 ring-sky-200',
  },
  vpn_reconnect: {
    headerLabel: 'IT Network Security • VPN Gateway',
    maxSeconds: 18,
    barColor: '#D83B01',
    iconBg: 'bg-amber-50 text-[#D83B01] ring-1 ring-amber-200',
  },
} as const;

export function SurpriseEventBanner() {
  const phase = useGameStore((s) => s.sim.phase);
  const surprisePrompt = useGameStore((s) => s.sim.surprisePrompt);
  const tasks = useGameStore((s) => s.sim.tasks);
  const tools = useGameStore((s) => s.sim.tools);
  const submitSurpriseChoice = useGameStore((s) => s.submitSurpriseChoice);

  if (phase !== 'active' || surprisePrompt.kind === 'none') {
    return null;
  }

  const meta = SURPRISE_META[surprisePrompt.kind];
  const secondsLeft = Math.max(0, Math.ceil(surprisePrompt.secondsLeft));
  const progressPct = Math.max(
    0,
    Math.min(100, (surprisePrompt.secondsLeft / meta.maxSeconds) * 100)
  );

  const hasPendingMail = tasks.some(
    (task) =>
      task.app === 'mail' && task.status === 'pending' && task.mailKind !== 'phishing'
  );
  const hasPendingSheet = tasks.some(
    (task) => task.app === 'sheets' && task.status === 'pending'
  );

  const handleChoice = (choiceId: string) => {
    playSubtleClick();
    submitSurpriseChoice(choiceId);
  };

  return (
    <section
      role="region"
      aria-label={surprisePrompt.title}
      className="win11-acrylic-card win11-window-shadow fixed top-3 right-3 z-[880] w-[360px] overflow-hidden rounded-lg border border-slate-300/90 text-slate-900"
    >
      <div className="h-1 w-full bg-slate-200/80">
        <div
          className="h-full transition-all duration-150"
          style={{
            width: `${progressPct}%`,
            backgroundColor: meta.barColor,
          }}
        />
      </div>

      <div className="flex items-center justify-between border-b border-slate-200/80 bg-[#F3F4F6]/90 px-3.5 py-2">
        <span className="text-[11px] font-semibold text-slate-700">{meta.headerLabel}</span>
        <span
          className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
            surprisePrompt.kind === 'vpn_reconnect'
              ? 'bg-amber-50 text-[#D83B01] ring-1 ring-amber-200'
              : 'bg-white text-slate-600 ring-1 ring-slate-200'
          }`}
        >
          {secondsLeft}s
        </span>
      </div>

      <div className="space-y-3 p-3.5">
        <div className="flex items-start gap-2.5">
          <div
            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${meta.iconBg}`}
          >
            {surprisePrompt.kind === 'coffee_run' && <Coffee className="h-4 w-4" />}
            {surprisePrompt.kind === 'intern_relief' && <Users className="h-4 w-4" />}
            {surprisePrompt.kind === 'vpn_reconnect' && <WifiOff className="h-4 w-4" />}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-xs font-semibold leading-snug text-slate-900">
              {surprisePrompt.title}
            </h2>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
              {surprisePrompt.kind === 'coffee_run'
                ? getToolEarnableCharges(tools.quick_template) > 0
                  ? 'Break room espresso is fresh. Take a 20s Coffee Boost (+8 KPI, 1.5x score) or keep grinding for +250 pts and +1 Quick Template.'
                  : getToolEarnableCharges(tools.dnd) > 0
                    ? 'Break room espresso is fresh. Take a 20s Coffee Boost (+8 KPI, 1.5x score) or keep grinding for +250 pts and +1 Do Not Disturb (Template cap reached).'
                    : 'Break room espresso is fresh. Take a 20s Coffee Boost (+8 KPI, 1.5x score) or keep grinding for a +350 pts bonus (Template cap reached).'
                : surprisePrompt.body}
            </p>
          </div>
        </div>

        {surprisePrompt.kind === 'coffee_run' && (
          <div className="flex flex-col gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() => handleChoice('take_break')}
              className="w-full rounded-md bg-[#0078D4] px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#106EBE] active:bg-[#005A9E]"
            >
              Take Coffee Boost (+8 KPI · 1.5x)
            </button>
            <button
              type="button"
              onClick={() => handleChoice('keep_grinding')}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              {getToolEarnableCharges(tools.quick_template) > 0
                ? 'Keep Grinding (+250 pts · +1 Template)'
                : getToolEarnableCharges(tools.dnd) > 0
                  ? 'Keep Grinding (+250 pts · +1 DND · Template cap)'
                  : 'Keep Grinding (+350 pts · Template cap)'}
            </button>
          </div>
        )}

        {surprisePrompt.kind === 'intern_relief' && (
          <div className="flex flex-col gap-1.5 pt-0.5">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={!hasPendingMail}
                onClick={() => handleChoice('accept_mail')}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  hasPendingMail
                    ? 'bg-[#0078D4] text-white shadow-2xs hover:bg-[#106EBE] active:bg-[#005A9E]'
                    : 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400'
                }`}
              >
                Clear Oldest Mail
              </button>
              <button
                type="button"
                disabled={!hasPendingSheet}
                onClick={() => handleChoice('accept_sheet')}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  hasPendingSheet
                    ? 'bg-[#107C41] text-white shadow-2xs hover:bg-[#0B6A36]'
                    : 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400'
                }`}
              >
                Clear Oldest Sheet
              </button>
            </div>
            <button
              type="button"
              onClick={() => handleChoice('decline')}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Handle Solo (+150 pts)
            </button>
          </div>
        )}

        {surprisePrompt.kind === 'vpn_reconnect' && (
          <div className="pt-0.5">
            <button
              type="button"
              onClick={() => handleChoice('reconnect')}
              className="w-full rounded-md bg-[#0078D4] px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#106EBE] active:bg-[#005A9E]"
            >
              Reconnect VPN (+120 pts · +3 KPI)
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
