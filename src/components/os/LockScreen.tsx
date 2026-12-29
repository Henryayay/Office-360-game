import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  History,
  Lock,
  ShieldCheck,
  Trash2,
  User,
  Wifi,
} from 'lucide-react';
import {
  DIFFICULTY_CONFIG,
  DIFFICULTY_ORDER,
  SHIFT_MODIFIER_CONFIG,
  SHIFT_MODIFIER_ORDER,
  type DifficultyId,
  type ShiftGrade,
} from '../../domain/types';
import { useRealDate } from '../../hooks/useRealDate';
import { useGameStore } from '../../store/gameStore';
import { formatRealLongDate } from '../../utils/realDate';
import { WindowsLogoIcon } from './AppIcon';

const ROLE_PACE_HINTS: Record<
  DifficultyId,
  { badge: string; paceNote: string; badgeClass: string }
> = {
  intern: {
    badge: 'Guided Day 1',
    paceNote: 'Relaxed pace',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  analyst: {
    badge: 'Steady Pace',
    paceNote: 'Balanced cadence',
    badgeClass: 'border-sky-200 bg-sky-50 text-[#005A9E]',
  },
  manager: {
    badge: 'Brisk Pace',
    paceNote: 'Tighter SLAs',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  vp: {
    badge: 'Executive Gauntlet',
    paceNote: 'High tempo',
    badgeClass: 'border-rose-200 bg-rose-50 text-[#A4262C]',
  },
};

function gradeBadgeClass(grade: ShiftGrade): string {
  switch (grade) {
    case 'S':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'A':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'B':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    case 'C':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'D':
      return 'bg-rose-50 text-rose-800 border-rose-200';
  }
}

export function LockScreen() {
  const initialDifficulty = useGameStore((s) => s.sim.difficulty);
  const selectedModifier = useGameStore((s) => s.sim.modifier);
  const setShiftModifier = useGameStore((s) => s.setShiftModifier);
  const leaderboard = useGameStore((s) => s.leaderboard);
  const clearLeaderboard = useGameStore((s) => s.clearLeaderboard);

  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyId>(initialDifficulty);
  const [showHistory, setShowHistory] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<DifficultyId | 'all'>('all');
  const today = useRealDate();

  const activeModifierConfig = SHIFT_MODIFIER_CONFIG[selectedModifier];

  const filteredEntries =
    historyFilter === 'all'
      ? leaderboard
      : leaderboard.filter((entry) => entry.difficulty === historyFilter);

  const handleSignIn = () => {
    useGameStore.getState().startShift(selectedDifficulty, selectedModifier);
  };

  return (
    <div className="win11-lockscreen-wallpaper relative flex h-screen w-screen flex-col items-center justify-between overflow-hidden px-6 py-5 text-slate-900">
      <header className="flex flex-col items-center text-center text-white drop-shadow-sm">
        <div className="text-6xl font-light tracking-tight leading-none">9:00 AM</div>
        <div className="mt-1.5 text-sm font-normal text-sky-100/95">
          {formatRealLongDate(today)}
        </div>
        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-sky-200/80">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Northwind Enterprise SSO • DESKTOP-OPS-4082</span>
        </div>
      </header>

      <main className="win11-acrylic-card w-full max-w-[580px] rounded-xl border border-white/60 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-200/90 text-slate-600 ring-1 ring-slate-300">
              <User className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900">James McCloud</div>
              <div className="text-xs text-slate-500">
                james.mccloud@northwind-corp.com • Corporate Sign-In
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowHistory((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              showHistory
                ? 'border-[#0078D4] bg-sky-50 text-[#0078D4]'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span>Shift History</span>
            {leaderboard.length > 0 && (
              <span className="rounded-full bg-slate-200/80 px-1.5 py-0.2 text-[10px] font-semibold text-slate-700">
                {leaderboard.length}
              </span>
            )}
          </button>
        </div>

        {!showHistory ? (
          <div className="space-y-3 p-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Select Workspace Role
                </span>
                <span className="text-[11px] text-slate-500">Shift Hours: 9:00 AM – 5:00 PM</span>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {DIFFICULTY_ORDER.map((id) => {
                  const cfg = DIFFICULTY_CONFIG[id];
                  const hint = ROLE_PACE_HINTS[id];
                  const isSelected = selectedDifficulty === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSelectedDifficulty(id)}
                      className={`group flex flex-col justify-between rounded-lg border p-2.5 text-left transition-all ${
                        isSelected
                          ? 'border-[#0078D4] bg-[#EFF6FC] ring-1 ring-[#0078D4]/40'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/80'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {cfg.displayTitle}
                        </span>
                        {isSelected && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0078D4]" />
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-600">{cfg.subtitle}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1 text-[10px]">
                        <span
                          className={`rounded border px-1.5 py-0.5 font-semibold ${hint.badgeClass}`}
                        >
                          {hint.badge}
                        </span>
                        <span className="rounded border border-slate-200 bg-white/85 px-1.5 py-0.5 text-slate-600 tabular-nums">
                          Cap {cfg.backlogThreshold} · {hint.paceNote}
                        </span>
                        <span className="rounded border border-slate-200 bg-white/85 px-1.5 py-0.5 text-slate-600 tabular-nums">
                          SLA {Math.round(cfg.slaMultiplier * 100)}%
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-slate-200/80 pt-3">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Shift Focus
                </span>
                <span className="text-[11px] font-medium text-slate-600">
                  {activeModifierConfig.label}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {SHIFT_MODIFIER_ORDER.map((id) => {
                  const cfg = SHIFT_MODIFIER_CONFIG[id];
                  const isSelected = selectedModifier === id;
                  const bonusPct = Math.round((cfg.scoreMultiplier - 1) * 100);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setShiftModifier(id)}
                      className={`flex flex-col items-start justify-between gap-1 rounded-lg border px-2.5 py-2 text-left transition-all ${
                        isSelected
                          ? 'border-[#0078D4] bg-[#EFF6FC] ring-1 ring-[#0078D4]/35'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/80'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: cfg.badgeColor }}
                        />
                        {bonusPct > 0 ? (
                          <span className="rounded bg-amber-50 px-1 py-0.2 font-mono text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200/90">
                            +{bonusPct}%
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium text-slate-400">1.0x</span>
                        )}
                      </div>
                      <span className="w-full truncate text-[11px] font-semibold text-slate-800">
                        {cfg.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="mt-1.5 truncate text-[11px] text-slate-600" title={activeModifierConfig.subtitle}>
                {activeModifierConfig.subtitle}
              </p>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-slate-200/80 pt-3">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Lock className="h-3.5 w-3.5 text-slate-400" />
                <span>Badge JM-4082 • Last sign-out: 01:18 AM</span>
              </div>

              <button
                type="button"
                onClick={handleSignIn}
                className="inline-flex items-center justify-center rounded-md bg-[#0078D4] px-6 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#106EBE] active:bg-[#005A9E]"
              >
                Sign in
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setHistoryFilter('all')}
                  className={`rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                    historyFilter === 'all'
                      ? 'bg-[#0078D4] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  All
                </button>
                {DIFFICULTY_ORDER.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setHistoryFilter(id)}
                    className={`rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                      historyFilter === id
                        ? 'bg-[#0078D4] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {DIFFICULTY_CONFIG[id].displayTitle.split(' ')[0]}
                  </button>
                ))}
              </div>

              {leaderboard.length > 0 && (
                <button
                  type="button"
                  onClick={clearLeaderboard}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-600 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Clear History</span>
                </button>
              )}
            </div>

            {filteredEntries.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50/70 py-10 text-center">
                <Clock className="h-6 w-6 text-slate-400" />
                <p className="mt-2 text-sm font-medium text-slate-700">No shift logs recorded</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Complete a workday to archive performance metrics here.
                </p>
              </div>
            ) : (
              <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-200 bg-white">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-[11px] font-semibold text-slate-500">
                    <tr className="border-b border-slate-200">
                      <th className="px-3 py-2">Role</th>
                      <th className="px-2 py-2 text-center">Grade</th>
                      <th className="px-2 py-2 text-right">Score</th>
                      <th className="px-2 py-2 text-right">WPM</th>
                      <th className="px-2 py-2 text-right">Acc</th>
                      <th className="px-3 py-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredEntries.map((entry) => {
                      const entryModifier =
                        entry.modifier && entry.modifier !== 'standard'
                          ? SHIFT_MODIFIER_CONFIG[entry.modifier]
                          : null;
                      return (
                        <tr key={entry.id} className="hover:bg-slate-50/80">
                          <td className="px-3 py-2 font-medium text-slate-800">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>{DIFFICULTY_CONFIG[entry.difficulty].displayTitle}</span>
                              {entryModifier && (
                                <span
                                  title={entryModifier.label}
                                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-1.5 py-0.2 text-[10px] font-medium text-slate-700"
                                >
                                  <span
                                    className="h-1.5 w-1.5 rounded-full"
                                    style={{ backgroundColor: entryModifier.badgeColor }}
                                  />
                                  <span>{entryModifier.shortLabel}</span>
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-2 py-2 text-center">
                            <span
                              className={`inline-block min-w-[22px] rounded border px-1.5 py-0.5 text-[11px] font-semibold ${gradeBadgeClass(
                                entry.grade
                              )}`}
                            >
                              {entry.grade}
                            </span>
                          </td>
                          <td className="px-2 py-2 text-right font-mono text-slate-800">
                            {entry.score.toLocaleString()}
                          </td>
                          <td className="px-2 py-2 text-right text-slate-600">{entry.avgWpm}</td>
                          <td className="px-2 py-2 text-right text-slate-600">
                            {entry.accuracyPct}%
                          </td>
                          <td className="px-3 py-2 text-right">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                entry.survived
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {entry.survived ? 'Clocked Out' : 'Terminated'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex justify-end border-t border-slate-200/80 pt-3">
              <button
                type="button"
                onClick={handleSignIn}
                className="inline-flex items-center justify-center rounded-md bg-[#0078D4] px-5 py-1.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#106EBE]"
              >
                Sign in as {DIFFICULTY_CONFIG[selectedDifficulty].displayTitle}
              </button>
            </div>
          </div>
        )}
      </main>

      <footer className="flex w-full items-center justify-between text-xs text-sky-100/85">
        <div className="flex items-center gap-2">
          <WindowsLogoIcon size={15} />
          <span>Windows 11 Enterprise • WorkHub 365 Managed Session</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <Wifi className="h-3.5 w-3.5" />
            <span>CorpNet-5G</span>
          </span>
          <span>EN-US</span>
        </div>
      </footer>
    </div>
  );
}
