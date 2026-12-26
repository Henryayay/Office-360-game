import { useState } from 'react';
import {
  Activity,
  BellOff,
  CalendarCheck,
  Coffee,
  FileSpreadsheet,
  Layers,
  MailCheck,
  MessageSquare,
  Presentation,
  ShieldAlert,
  Sparkles,
  Target,
  Users,
  Zap,
} from 'lucide-react';
import {
  DIFFICULTY_CONFIG,
  SHIFT_DURATION_MINUTES,
  SHIFT_MODIFIER_CONFIG,
  WORKDAY_SCHEDULE,
  type ActiveBuff,
  type ToolId,
  type WorkdayPeriodId,
} from '../../domain/types';
import {
  computeAccuracyPct,
  computeAverageWpm,
  formatShiftTime,
  getKpiTier,
  getPendingTaskCount,
  getToolEarnableCharges,
  getToolRemainingRunUses,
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
    subtitle: 'Pauses incoming WorkChat and non-critical chat spawns for 30 seconds while you focus.',
    actionLabel: 'Activate DND',
  },
  quick_template: {
    name: 'Quick Template',
    subtitle: 'Auto-completes the oldest pending Mail 365 reply with full credit.',
    actionLabel: 'Use Template',
  },
};

function renderActiveBuffCard(buff: ActiveBuff) {
  const secondsLeft = Math.max(1, Math.ceil(buff.remainingSec));

  if (buff.kind === 'coffee_boost') {
    const timePct = Math.max(0, Math.min(100, (buff.remainingSec / 45) * 100));
    const pauseLeft = Math.ceil(buff.spawnPauseRemainingSec ?? 0);
    return (
      <div
        key="coffee_boost"
        className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-950">
            <Coffee className="h-3.5 w-3.5 text-emerald-700" />
            <span>Coffee Boost</span>
          </span>
          <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200 tabular-nums">
            {buff.scoreMultiplier}x · {secondsLeft}s
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-emerald-200/70">
          <div
            className="h-full rounded-full bg-emerald-600 transition-all duration-150"
            style={{ width: `${timePct}%` }}
          />
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-emerald-900/90">
          {pauseLeft > 0
            ? `New task spawns paused (${pauseLeft}s left) and ${buff.scoreMultiplier}x points on every cleared task.`
            : `${buff.scoreMultiplier}x score multiplier active across all completed tasks.`}
        </p>
      </div>
    );
  }

  if (buff.kind === 'all_hands_breather') {
    const timePct = Math.max(0, Math.min(100, (buff.remainingSec / 25) * 100));
    return (
      <div
        key="all_hands_breather"
        className="rounded-lg border border-sky-200 bg-sky-50/65 p-3"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <Users className="h-3.5 w-3.5 text-[#0078D4]" />
            <span>All-Hands Town Hall Breather</span>
          </span>
          <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-[#005A9E] ring-1 ring-sky-200 tabular-nums">
            {buff.scoreMultiplier}x · {secondsLeft}s
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-sky-200/70">
          <div
            className="h-full rounded-full bg-[#0078D4] transition-all duration-150"
            style={{ width: `${timePct}%` }}
          />
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-slate-700">
          Incoming shift spawns are paused during Town Hall while completed deliverables earn{' '}
          {buff.scoreMultiplier}x score.
        </p>
      </div>
    );
  }

  const bountyPct = Math.max(
    0,
    Math.min(100, (buff.completedCount / Math.max(1, buff.targetCount)) * 100)
  );
  return (
    <div
      key="spot_check_bounty"
      className="rounded-lg border border-amber-200 bg-amber-50/70 p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-950">
          <Target className="h-3.5 w-3.5 text-amber-700" />
          <span>Executive Spot-Check Bounty</span>
        </span>
        <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-amber-900 ring-1 ring-amber-200 tabular-nums">
          {buff.completedCount}/{buff.targetCount} · {secondsLeft}s
        </span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-amber-200/80">
        <div
          className="h-full rounded-full bg-[#D83B01] transition-all duration-150"
          style={{ width: `${bountyPct}%` }}
        />
      </div>
      <p className="mt-1.5 text-[11px] leading-snug text-amber-950/90">
        Clear {buff.targetCount} tasks before timer ends for +{buff.rewardScore} pts, +
        {buff.rewardKpi} KPI, and +1 tool charge (no penalty if missed).
      </p>
    </div>
  );
}

export function WorkHubPopover() {
  const sim = useGameStore((s) => s.sim);
  const triggerTool = useGameStore((s) => s.triggerTool);
  const [toolFeedback, setToolFeedback] = useState<string | null>(null);

  const diffConfig = DIFFICULTY_CONFIG[sim.difficulty];
  const modifierConfig = SHIFT_MODIFIER_CONFIG[sim.modifier];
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
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span
            title={modifierConfig.subtitle}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: modifierConfig.badgeColor }}
            />
            <span>{modifierConfig.shortLabel}</span>
            {modifierConfig.scoreMultiplier > 1 && (
              <span className="font-mono text-[11px] font-semibold text-slate-900">
                {modifierConfig.scoreMultiplier.toFixed(2)}x
              </span>
            )}
          </span>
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

            <div className="mt-3 grid grid-cols-5 gap-1.5 text-center text-[11px]">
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
              <div className="rounded border border-slate-200 bg-slate-50 py-1.5">
                <div className="text-slate-500">Slides</div>
                <div className="font-semibold text-slate-900">{unread.slides}</div>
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

        {sim.activeBuffs.length > 0 && (
          <section className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Sparkles className="h-3.5 w-3.5 text-[#0078D4]" />
                <span>Active Shift Perks &amp; Bounties</span>
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 tabular-nums">
                {sim.activeBuffs.length} active
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {sim.activeBuffs.map((buff) => renderActiveBuffCard(buff))}
            </div>
          </section>
        )}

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
              const usesLeft = getToolRemainingRunUses(tool);
              const earnable = getToolEarnableCharges(tool);
              const capReached = tool.runCap !== null && usesLeft <= 0;
              const canActivate =
                sim.phase === 'active' &&
                !capReached &&
                tool.charges > 0 &&
                !isActive &&
                !onCooldown;
              const streakPct =
                earnable <= 0
                  ? 100
                  : Math.min(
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
                      <div className="flex items-center gap-1.5">
                        {tool.runCap !== null && (
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ring-1 ${
                              capReached
                                ? 'bg-rose-50 text-[#A4262C] ring-rose-200'
                                : 'bg-sky-50 text-[#005A9E] ring-sky-200'
                            }`}
                          >
                            {usesLeft}/{tool.runCap} shift left
                          </span>
                        )}
                        <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200 tabular-nums">
                          {tool.charges} ready
                        </span>
                      </div>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-600">{meta.subtitle}</p>
                  </div>

                  <div className="mt-3 space-y-2">
                    <div>
                      <div className="flex items-center justify-between text-[10px] text-slate-500">
                        <span>
                          {capReached
                            ? 'Shift limit reached'
                            : earnable <= 0 && tool.runCap !== null
                              ? 'Max shift templates earned'
                              : 'Streak charge progress'}
                        </span>
                        <span className="tabular-nums">
                          {tool.runCap !== null && earnable <= 0
                            ? `${tool.usesThisRun}/${tool.runCap} used`
                            : `${tool.streakProgress} / ${tool.streakNeeded}`}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full transition-all duration-150 ${
                            capReached ? 'bg-slate-400' : 'bg-[#0078D4]'
                          }`}
                          style={{ width: `${streakPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-slate-600 tabular-nums">
                        {capReached
                          ? `Limit reached (${tool.runCap}/${tool.runCap})`
                          : isActive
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
                        {capReached ? 'Cap Reached' : meta.actionLabel}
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
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
              <div className="flex items-center gap-1 text-[11px] text-slate-500">
                <MailCheck className="h-3 w-3 shrink-0 text-[#0078D4]" />
                <span className="truncate">Emails Sent</span>
              </div>
              <div className="mt-0.5 text-base font-semibold text-slate-900 tabular-nums">
                {sim.stats.emailsSent}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
              <div className="flex items-center gap-1 text-[11px] text-slate-500">
                <FileSpreadsheet className="h-3 w-3 shrink-0 text-[#107C41]" />
                <span className="truncate">Sheets Audited</span>
              </div>
              <div className="mt-0.5 text-base font-semibold text-slate-900 tabular-nums">
                {sim.stats.sheetsAudited}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
              <div className="flex items-center gap-1 text-[11px] text-slate-500">
                <CalendarCheck className="h-3 w-3 shrink-0 text-[#038387]" />
                <span className="truncate">Meetings Booked</span>
              </div>
              <div className="mt-0.5 text-base font-semibold text-slate-900 tabular-nums">
                {sim.stats.meetingsScheduled}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
              <div className="flex items-center gap-1 text-[11px] text-slate-500">
                <MessageSquare className="h-3 w-3 shrink-0 text-[#6264A7]" />
                <span className="truncate">Chats Resolved</span>
              </div>
              <div className="mt-0.5 text-base font-semibold text-slate-900 tabular-nums">
                {sim.stats.chatsResolved}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
              <div className="flex items-center gap-1 text-[11px] text-slate-500">
                <Presentation className="h-3 w-3 shrink-0 text-[#B7472A]" />
                <span className="truncate">Slides Polished</span>
              </div>
              <div className="mt-0.5 text-base font-semibold text-slate-900 tabular-nums">
                {sim.stats.slidesPolished}
              </div>
            </div>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div className="rounded-md border border-slate-200 bg-white p-2.5">
              <div className="flex items-center gap-1 text-[11px] text-slate-500">
                <Layers className="h-3 w-3 shrink-0 text-[#038387]" />
                <span className="truncate">Calendar Lines</span>
              </div>
              <div className="mt-0.5 text-base font-semibold text-slate-900 tabular-nums">
                {sim.stats.calendarLinesCleared}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 bg-white p-2.5">
              <div className="flex items-center gap-1 text-[11px] text-slate-500">
                <ShieldAlert className="h-3 w-3 shrink-0 text-[#D83B01]" />
                <span className="truncate">Phishing Caught</span>
              </div>
              <div className="mt-0.5 text-base font-semibold text-slate-900 tabular-nums">
                {sim.stats.phishingCaught}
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
              <div className="truncate text-[11px] text-slate-500">Streak</div>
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
