import {
  AlertTriangle,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  LogOut,
  RotateCcw,
  Users,
} from 'lucide-react';
import {
  DIFFICULTY_CONFIG,
  SHIFT_MODIFIER_CONFIG,
  type ShiftGrade,
} from '../../domain/types';
import {
  computeAccuracyPct,
  computeAverageWpm,
  computeShiftGrade,
  formatShiftTime,
} from '../../engine/simulation';
import { useRealDate } from '../../hooks/useRealDate';
import { useGameStore } from '../../store/gameStore';
import { formatRealLongDate } from '../../utils/realDate';
import { AppIcon } from './AppIcon';

function gradeStyle(grade: ShiftGrade): string {
  switch (grade) {
    case 'S':
      return 'border-emerald-300 bg-emerald-50 text-emerald-800';
    case 'A':
      return 'border-sky-300 bg-sky-50 text-sky-800';
    case 'B':
      return 'border-indigo-300 bg-indigo-50 text-indigo-800';
    case 'C':
      return 'border-amber-300 bg-amber-50 text-amber-800';
    case 'D':
      return 'border-rose-300 bg-rose-50 text-rose-800';
  }
}

export function ShiftEndOverlay() {
  const sim = useGameStore((s) => s.sim);
  const leaderboard = useGameStore((s) => s.leaderboard);
  const startShift = useGameStore((s) => s.startShift);
  const returnToLockScreen = useGameStore((s) => s.returnToLockScreen);
  const today = useRealDate();

  if (sim.phase !== 'fired' && sim.phase !== 'clocked_out') {
    return null;
  }

  const diffConfig = DIFFICULTY_CONFIG[sim.difficulty];
  const modifierConfig = SHIFT_MODIFIER_CONFIG[sim.modifier];
  const avgWpm = computeAverageWpm(sim.stats);
  const accuracyPct = computeAccuracyPct(sim.stats);
  const grade = computeShiftGrade(sim);

  if (sim.phase === 'fired') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="hr-sync-title"
        className="fixed inset-0 z-[980] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      >
        <div className="win11-window-shadow w-full max-w-[540px] overflow-hidden rounded-lg border border-slate-300 bg-white text-slate-900">
          <div className="flex items-center justify-between bg-[#0078D4] px-4 py-2.5 text-white">
            <div className="flex items-center gap-2">
              <AppIcon app="calendar" size={16} />
              <span className="text-xs font-semibold">
                Calendar Invite • Mandatory Attendance
              </span>
            </div>
            <span className="rounded bg-white/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
              Response Required
            </span>
          </div>

          <div className="space-y-4 p-5">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-50 text-[#A4262C] ring-1 ring-rose-200">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div>
                <h2 id="hr-sync-title" className="text-base font-semibold text-slate-900">
                  Quick 15-min Sync — HR &amp; Alex Rivera (Mandatory)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Organizer: Alex Rivera (People Operations) • Role: {diffConfig.displayTitle} •{' '}
                  Focus: {modifierConfig.label}
                </p>
              </div>
            </div>

            <div className="space-y-1.5 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
              <div className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 text-slate-500" />
                <span>
                  Scheduled: Immediate ({formatShiftTime(sim.shiftMinutes)}) • Badge JM-4082 Paused • Floor 4 Footage Preserved
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Users className="h-3.5 w-3.5 text-slate-500" />
                <span>Attendees: James McCloud (JM-4082), Alex Rivera (HRBP), Marcus Webb (IT Security), Building Security (Lobby A)</span>
              </div>
            </div>

            <div className="rounded-md border border-rose-200 bg-rose-50/70 px-3.5 py-3 text-xs leading-relaxed text-rose-950">
              <div className="font-semibold text-[#A4262C]">Notice of Shift Termination</div>
              <p className="mt-1">
                {sim.terminationReason ??
                  'Your WorkHub KPI index fell below the mandatory continuity threshold.'}
              </p>
            </div>

            <div className="space-y-2">
              <div className="grid grid-cols-4 gap-2">
                <div className="rounded-md border border-slate-200 bg-white p-2.5 text-center">
                  <div className="text-[10px] uppercase tracking-wide text-slate-500">Final KPI</div>
                  <div className="mt-0.5 text-sm font-semibold text-[#A4262C] tabular-nums">
                    {Math.round(sim.kpiScore)} / 100
                  </div>
                </div>
                <div className="rounded-md border border-slate-200 bg-white p-2.5 text-center">
                  <div className="text-[10px] uppercase tracking-wide text-slate-500">Cleared</div>
                  <div className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                    {sim.stats.tasksCompleted}
                  </div>
                </div>
                <div className="rounded-md border border-slate-200 bg-white p-2.5 text-center">
                  <div className="text-[10px] uppercase tracking-wide text-slate-500">Avg WPM</div>
                  <div className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                    {avgWpm}
                  </div>
                </div>
                <div className="rounded-md border border-slate-200 bg-white p-2.5 text-center">
                  <div className="text-[10px] uppercase tracking-wide text-slate-500">Accuracy</div>
                  <div className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                    {accuracyPct}%
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2 text-center">
                  <div className="text-[10px] uppercase tracking-wide text-slate-500">
                    Slides Polished
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                    {sim.stats.slidesPolished}
                  </div>
                </div>
                <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2 text-center">
                  <div className="text-[10px] uppercase tracking-wide text-slate-500">
                    Calendar Lines
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                    {sim.stats.calendarLinesCleared}
                  </div>
                </div>
                <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2 text-center">
                  <div className="text-[10px] uppercase tracking-wide text-slate-500">
                    Phish Caught
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                    {sim.stats.phishingCaught}
                  </div>
                </div>
                <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2 text-center">
                  <div className="text-[10px] uppercase tracking-wide text-slate-500">
                    Surprises
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                    {sim.stats.surprisesCompleted}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={returnToLockScreen}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Return to Sign-In</span>
              </button>
              <button
                type="button"
                onClick={() => startShift(sim.difficulty, sim.modifier)}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#0078D4] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#106EBE]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Clock In Again</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const roleLeaderboard = leaderboard
    .filter((entry) => entry.difficulty === sim.difficulty)
    .slice(0, 5);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="eod-summary-title"
      className="fixed inset-0 z-[980] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
    >
      <div className="win11-window-shadow max-h-[92vh] w-full max-w-[600px] overflow-y-auto rounded-lg border border-slate-300 bg-white text-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#F3F4F6] px-5 py-3">
          <div className="flex items-center gap-2">
            <AppIcon app="workhub" size={18} />
            <div>
              <h2 id="eod-summary-title" className="text-sm font-semibold text-slate-900">
                5:00 PM — End of Day Performance Summary
              </h2>
              <div className="text-[11px] text-slate-500">
                {diffConfig.displayTitle} • {modifierConfig.label} • {formatRealLongDate(today)}
              </div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Shift Completed
          </span>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50/80 p-4">
            <div className="space-y-1">
              <div className="text-xs font-medium text-slate-500">Total Shift Score</div>
              <div className="text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {sim.stats.score.toLocaleString()}
              </div>
              <div className="text-xs text-slate-600">
                Final KPI Index: <span className="font-semibold">{Math.round(sim.kpiScore)}/100</span>{' '}
                • Tasks Missed: <span className="font-semibold">{sim.stats.tasksMissed}</span>
              </div>
            </div>

            <div
              className={`flex h-20 w-20 flex-col items-center justify-center rounded-xl border ${gradeStyle(
                grade
              )}`}
            >
              <span className="text-[10px] font-semibold uppercase tracking-wider opacity-80">
                Rating
              </span>
              <span className="text-3xl font-bold leading-none">{grade}</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              <div className="rounded-md border border-slate-200 bg-white p-2 text-center">
                <div className="text-[10px] text-slate-500">Avg WPM</div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                  {avgWpm}
                </div>
              </div>
              <div className="rounded-md border border-slate-200 bg-white p-2 text-center">
                <div className="text-[10px] text-slate-500">Accuracy</div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                  {accuracyPct}%
                </div>
              </div>
              <div className="rounded-md border border-slate-200 bg-white p-2 text-center">
                <div className="text-[10px] text-slate-500">Completed</div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                  {sim.stats.tasksCompleted}
                </div>
              </div>
              <div className="rounded-md border border-slate-200 bg-white p-2 text-center">
                <div className="text-[10px] text-slate-500">Cross-App</div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                  {sim.stats.crossAppResolved}
                </div>
              </div>
              <div className="rounded-md border border-slate-200 bg-white p-2 text-center">
                <div className="text-[10px] text-slate-500">Best Streak</div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                  {sim.stats.bestStreak}
                </div>
              </div>
              <div className="rounded-md border border-slate-200 bg-white p-2 text-center">
                <div className="text-[10px] text-slate-500">IT Updates</div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                  {sim.stats.hazardsPostponed}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2 text-center">
                <div className="text-[10px] text-slate-500">Slides Polished</div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                  {sim.stats.slidesPolished}
                </div>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2 text-center">
                <div className="text-[10px] text-slate-500">Calendar Lines</div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                  {sim.stats.calendarLinesCleared}
                </div>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2 text-center">
                <div className="text-[10px] text-slate-500">Phish Caught</div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                  {sim.stats.phishingCaught}
                </div>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2 text-center">
                <div className="text-[10px] text-slate-500">Surprises</div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                  {sim.stats.surprisesCompleted}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Award className="h-3.5 w-3.5 text-[#0078D4]" />
                <span>Top Recorded Shifts — {diffConfig.displayTitle}</span>
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                <Calendar className="h-3 w-3" />
                <span>Local History</span>
              </span>
            </div>

            {roleLeaderboard.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-slate-500">
                Shift record saved to workstation history.
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] uppercase text-slate-500">
                    <th className="px-3 py-1.5">#</th>
                    <th className="px-2 py-1.5">Grade</th>
                    <th className="px-2 py-1.5 text-right">Score</th>
                    <th className="px-2 py-1.5 text-right">WPM</th>
                    <th className="px-2 py-1.5 text-right">Accuracy</th>
                    <th className="px-3 py-1.5 text-right">Cleared</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {roleLeaderboard.map((entry, idx) => (
                    <tr key={entry.id}>
                      <td className="px-3 py-1.5 text-slate-500">{idx + 1}</td>
                      <td className="px-2 py-1.5 font-semibold text-slate-800">{entry.grade}</td>
                      <td className="px-2 py-1.5 text-right font-mono text-slate-800">
                        {entry.score.toLocaleString()}
                      </td>
                      <td className="px-2 py-1.5 text-right text-slate-600">{entry.avgWpm}</td>
                      <td className="px-2 py-1.5 text-right text-slate-600">
                        {entry.accuracyPct}%
                      </td>
                      <td className="px-3 py-1.5 text-right text-slate-600">
                        {entry.tasksCompleted}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-3">
            <span className="text-[11px] text-slate-400">
              Badge JM-4082 clocked out • Floor 4 Annex B remains restricted
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={returnToLockScreen}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
              <button
                type="button"
                onClick={() => startShift(sim.difficulty, sim.modifier)}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#0078D4] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#106EBE]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Next Shift</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
