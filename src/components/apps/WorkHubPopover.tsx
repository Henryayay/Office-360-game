import { useState } from 'react';
import {
  Activity,
  BellOff,
  CalendarCheck,
  FileSpreadsheet,
  MailCheck,
  MessageSquare,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  DIFFICULTY_CONFIG,
  SHIFT_DURATION_MINUTES,
  WORKDAY_SCHEDULE,
  type ToolId,
  type WorkdayPeriodId,
} from '../../domain/types';
import {
  computeAccuracyPct,
  computeAverageWpm,
  formatShiftTime,
  getKpiTier,
  getPendingTaskCount,
  getUnreadCounts,
  getWorkdayPeriod,
} from '../../engine/simulation';
import { playSubtleClick } from '../../audio/osSounds';
import { useGameStore } from '../../store/gameStore';

const PERIOD_SHORT_LABELS: Record<WorkdayPeriodId, string> = {
  morning_warmup: 'Warm-Up',
  standup_ramp: 'Standup',
  pre_lunch_rush: 'Pre-Lunch',
  lunch_lull: 'Lunch',
  afternoon_dump: 'Afternoon',
  client_fire_drill: 'Fire Drill',
  eod_climax: 'EOD',
};

const TOOL_METADATA: Record<
  ToolId,
  { name: string; subtitle: string; actionLabel: string }
> = {
  dnd: {
    name: 'Do Not Disturb',
    subtitle: 'Pauses new incoming shift tasks for 30 seconds while you clear backlog.',
    actionLabel: 'Activate DND',
  },
  quick_template: {
    name: 'Quick Template',
    subtitle: 'Auto-completes the oldest pending Mail 365 reply with full credit.',
    actionLabel: 'Use Template',
  },
};

export function WorkHubPopover() {
  const sim = useGameStore((s) => s.sim);
  const triggerTool = useGameStore((s) => s.triggerTool);
  const [toolFeedback, setToolFeedback] = useState<string | null>(null);

  const diffConfig = DIFFICULTY_CONFIG[sim.difficulty];
  const kpiTier = getKpiTier(sim.kpiScore);
  const period = getWorkdayPeriod(sim.shiftMinutes);
  const pendingCount = getPendingTaskCount(sim);
  const unread = getUnreadCounts(sim);
  const avgWpm = computeAverageWpm(sim.stats);
  const accuracyPct = computeAccuracyPct(sim.stats);
  const shiftProgressPct = Math.min(100, Math.max(0, (sim.shiftMinutes / SHIFT_DURATION_MINUTES) * 100));
  const isOverflowing = pendingCount > diffConfig.backlogThreshold;

  const handleActivateTool = (toolId: ToolId) => {
    playSubtleClick();
    const res = triggerTool(toolId);
    if (res.activated) {
      setToolFeedback(
        toolId === 'dnd'
          ? 'Do Not Disturb enabled for 30 seconds.'
          : 'Quick Template dispatched the oldest Mail reply.'
      );
      return;
    }
    setToolFeedback(res.reason ?? 'Tool is currently unavailable.');
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-[#F8F9FA] text-slate-900">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3">
        <div>
          <h1 className="text-sm font-semibold text-slate-900">WorkHub KPI Portal</h1>
          <p className="text-xs text-slate-500">
            {diffConfig.displayTitle} • Live Shift Telemetry ({formatShiftTime(sim.shiftMinutes)})
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-800"
          >
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: kpiTier.badgeColor }}
            />
            <span>{kpiTier.label}</span>
          </span>
        </div>
      </header>

      <div className="space-y-4 p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Activity className="h-3.5 w-3.5 text-[#0078D4]" />
                <span>KPI Standing Index</span>
              </span>
              <span className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {Math.round(sim.kpiScore)} <span className="text-xs font-normal text-slate-400">/ 100</span>
              </span>
            </div>

            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full transition-all duration-200"
                style={{
                  width: `${Math.max(0, Math.min(100, sim.kpiScore))}%`,
                  backgroundColor: kpiTier.badgeColor,
                }}
              />
            </div>

            <p className="mt-2 text-xs leading-snug text-slate-600">{kpiTier.description}</p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">Active Backlog Queue</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                  isOverflowing
                    ? 'bg-rose-50 text-[#A4262C] ring-1 ring-rose-200'
                    : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                }`}
              >
                {pendingCount} / {diffConfig.backlogThreshold} cap
              </span>
            </div>

            <div className="mt-3 grid grid-cols-4 gap-1.5 text-center text-[11px]">
              <div className="rounded border border-slate-200 bg-slate-50 py-1.5">
                <div className="text-slate-500">Mail</div>
                <div className="font-semibold text-slate-900">{unread.mail}</div>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 py-1.5">
                <div className="text-slate-500">Sheets</div>
                <div className="font-semibold text-slate-900">{unread.sheets}</div>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 py-1.5">
                <div className="text-slate-500">Cal</div>
                <div className="font-semibold text-slate-900">{unread.calendar}</div>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 py-1.5">
                <div className="text-slate-500">Chat</div>
                <div className="font-semibold text-slate-900">{unread.chat}</div>
              </div>
            </div>

            <p className="mt-2 text-[11px] text-slate-500">
              {isOverflowing
                ? 'Queue above threshold — KPI drain is active until pending items clear.'
                : 'Queue within target SLA capacity.'}
            </p>
          </div>
        </div>

        <section className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">
              Workday Schedule Timeline
            </span>
            <span className="text-xs font-medium text-[#0078D4]">{period.label}</span>
          </div>

          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-[#0078D4] transition-all duration-200"
              style={{ width: `${shiftProgressPct}%` }}
            />
          </div>

          <div className="mt-2.5 grid grid-cols-7 gap-1">
            {WORKDAY_SCHEDULE.map((seg) => {
              const isCurrent = seg.id === period.id;
              const isPast = sim.shiftMinutes >= seg.endMin;
              return (
                <div
                  key={seg.id}
                  title={`${seg.label} (${formatShiftTime(seg.startMin)} – ${formatShiftTime(seg.endMin)})`}
                  className={`rounded border px-1.5 py-1 text-center text-[10px] leading-tight transition-colors ${
                    isCurrent
                      ? 'border-[#0078D4] bg-[#EFF6FC] font-semibold text-[#0078D4]'
                      : isPast
                        ? 'border-slate-200 bg-slate-100 text-slate-500'
                        : 'border-slate-200/70 bg-white text-slate-500'
                  }`}
                >
                  <div className="truncate">{PERIOD_SHORT_LABELS[seg.id]}</div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Zap className="h-3.5 w-3.5 text-[#C43E1C]" />
              <span>Corporate Productivity Tools</span>
            </span>
            {toolFeedback && (
              <span className="text-[11px] font-medium text-[#0078D4]">{toolFeedback}</span>
            )}
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(['dnd', 'quick_template'] as const).map((toolId) => {
              const tool = sim.tools[toolId];
              const meta = TOOL_METADATA[toolId];
              const isActive = tool.activeRemainingSec > 0;
              const onCooldown = tool.cooldownRemainingSec > 0;
              const canActivate =
                sim.phase === 'active' && tool.charges > 0 && !isActive && !onCooldown;
              const streakPct = Math.min(
                100,
                Math.round((tool.streakProgress / Math.max(1, tool.streakNeeded)) * 100)
              );

              return (
                <div
                  key={toolId}
                  className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/60 p-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                        {toolId === 'dnd' ? (
                          <BellOff className="h-3.5 w-3.5 text-indigo-600" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5 text-[#0078D4]" />
                        )}
                        <span>{meta.name}</span>
                      </span>
                      <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200">
                        {tool.charges} / {tool.maxCharges}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-600">{meta.subtitle}</p>
                  </div>

                  <div className="mt-3 space-y-2">
                    <div>
                      <div className="flex items-center justify-between text-[10px] text-slate-500">
                        <span>Streak charge progress</span>
                        <span>
                          {tool.streakProgress} / {tool.streakNeeded}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full bg-[#0078D4] transition-all duration-150"
                          style={{ width: `${streakPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-slate-600 tabular-nums">
                        {isActive
                          ? `Active: ${Math.ceil(tool.activeRemainingSec)}s`
                          : onCooldown
                            ? `Cooldown: ${Math.ceil(tool.cooldownRemainingSec)}s`
                            : tool.charges > 0
                              ? 'Ready'
                              : 'Build streak to earn'}
                      </span>
                      <button
                        type="button"
                        disabled={!canActivate}
                        onClick={() => handleActivateTool(toolId)}
                        className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                          canActivate
                            ? 'bg-[#0078D4] text-white hover:bg-[#106EBE]'
                            : 'cursor-not-allowed bg-slate-200 text-slate-500'
                        }`}
                      >
                        {meta.actionLabel}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="mb-3 text-xs font-semibold text-slate-700">Live Shift Metrics</div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
              <div className="flex items-center gap-1 text-[11px] text-slate-500">
                <MailCheck className="h-3 w-3 text-[#0078D4]" />
                <span>Emails Sent</span>
              </div>
              <div className="mt-0.5 text-base font-semibold text-slate-900 tabular-nums">
                {sim.stats.emailsSent}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
              <div className="flex items-center gap-1 text-[11px] text-slate-500">
                <FileSpreadsheet className="h-3 w-3 text-[#107C41]" />
                <span>Sheets Audited</span>
              </div>
              <div className="mt-0.5 text-base font-semibold text-slate-900 tabular-nums">
                {sim.stats.sheetsAudited}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
              <div className="flex items-center gap-1 text-[11px] text-slate-500">
                <CalendarCheck className="h-3 w-3 text-[#038387]" />
                <span>Meetings Booked</span>
              </div>
              <div className="mt-0.5 text-base font-semibold text-slate-900 tabular-nums">
                {sim.stats.meetingsScheduled}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
              <div className="flex items-center gap-1 text-[11px] text-slate-500">
                <MessageSquare className="h-3 w-3 text-[#6264A7]" />
                <span>Chats Resolved</span>
              </div>
              <div className="mt-0.5 text-base font-semibold text-slate-900 tabular-nums">
                {sim.stats.chatsResolved}
              </div>
            </div>

            <div className="rounded-md border border-slate-200 bg-white p-2.5">
              <div className="text-[11px] text-slate-500">Avg WPM</div>
              <div className="mt-0.5 text-base font-semibold text-slate-900 tabular-nums">
                {avgWpm}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 bg-white p-2.5">
              <div className="text-[11px] text-slate-500">Accuracy</div>
              <div className="mt-0.5 text-base font-semibold text-slate-900 tabular-nums">
                {accuracyPct}%
              </div>
            </div>
            <div className="rounded-md border border-slate-200 bg-white p-2.5">
              <div className="text-[11px] text-slate-500">Streak (Now / Best)</div>
              <div className="mt-0.5 text-base font-semibold text-slate-900 tabular-nums">
                {sim.stats.currentStreak} / {sim.stats.bestStreak}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 bg-white p-2.5">
              <div className="text-[11px] text-slate-500">Shift Score</div>
              <div className="mt-0.5 text-base font-semibold text-slate-900 tabular-nums">
                {sim.stats.score.toLocaleString()}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
