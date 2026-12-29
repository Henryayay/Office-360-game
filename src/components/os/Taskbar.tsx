import { useEffect, useRef, useState } from 'react';
import {
  BellOff,
  CalendarClock,
  Coffee,
  Keyboard,
  LogOut,
  Target,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  APP_ORDER,
  APP_REGISTRY,
  DIFFICULTY_CONFIG,
  SHIFT_MODIFIER_CONFIG,
  type ActiveBuff,
  type AppId,
  type TaskAppId,
} from '../../domain/types';
import {
  formatShiftTime,
  getKpiTier,
  getPendingTaskCount,
  getUnreadCounts,
  getWorkdayPeriod,
} from '../../engine/simulation';
import { playSubtleClick } from '../../audio/osSounds';
import { useRealDate } from '../../hooks/useRealDate';
import { useDesktopStore } from '../../store/desktopStore';
import { useGameStore } from '../../store/gameStore';
import { formatRealTaskbarDate } from '../../utils/realDate';
import { AppIcon, WindowsLogoIcon } from './AppIcon';

function isTaskApp(app: AppId): app is TaskAppId {
  return (
    app === 'mail' ||
    app === 'sheets' ||
    app === 'calendar' ||
    app === 'chat' ||
    app === 'slides'
  );
}

function renderBuffPill(buff: ActiveBuff, onInspect: () => void) {
  const secondsLeft = Math.max(1, Math.ceil(buff.remainingSec));

  if (buff.kind === 'coffee_boost') {
    return (
      <button
        key="coffee_boost"
        type="button"
        onClick={onInspect}
        title={`Coffee Boost: ${buff.scoreMultiplier}x score multiplier (${secondsLeft}s remaining)`}
        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/95 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 tabular-nums transition-colors hover:bg-emerald-100/90"
      >
        <Coffee className="h-3 w-3 shrink-0 text-emerald-700" />
        <span className="max-w-[148px] truncate">
          Coffee Boost · {buff.scoreMultiplier}x · {secondsLeft}s
        </span>
      </button>
    );
  }

  if (buff.kind === 'all_hands_breather') {
    return (
      <button
        key="all_hands_breather"
        type="button"
        onClick={onInspect}
        title={`All-Hands Breather: Spawns paused & ${buff.scoreMultiplier}x score (${secondsLeft}s remaining)`}
        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-sky-200 bg-sky-50/95 px-2 py-0.5 text-[10px] font-semibold text-[#005A9E] tabular-nums transition-colors hover:bg-sky-100/90"
      >
        <Users className="h-3 w-3 shrink-0 text-[#0078D4]" />
        <span className="max-w-[136px] truncate">
          All-Hands · {buff.scoreMultiplier}x · {secondsLeft}s
        </span>
      </button>
    );
  }

  return (
    <button
      key="spot_check_bounty"
      type="button"
      onClick={onInspect}
      title={`Executive Spot-Check Bounty: ${buff.completedCount}/${buff.targetCount} tasks (${secondsLeft}s left)`}
      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-50/95 px-2 py-0.5 text-[10px] font-semibold text-amber-900 tabular-nums transition-colors hover:bg-amber-100/90"
    >
      <Target className="h-3 w-3 shrink-0 text-amber-700" />
      <span className="max-w-[140px] truncate">
        Spot-Check {buff.completedCount}/{buff.targetCount} · {secondsLeft}s
      </span>
    </button>
  );
}

export function Taskbar() {
  const sim = useGameStore((s) => s.sim);
  const returnToLockScreen = useGameStore((s) => s.returnToLockScreen);
  const windows = useDesktopStore((s) => s.windows);
  const focusedApp = useDesktopStore((s) => s.focusedApp);
  const muted = useDesktopStore((s) => s.muted);
  const focusApp = useDesktopStore((s) => s.focusApp);
  const minimizeApp = useDesktopStore((s) => s.minimizeApp);
  const toggleMuted = useDesktopStore((s) => s.toggleMuted);

  const [startOpen, setStartOpen] = useState(false);
  const startContainerRef = useRef<HTMLDivElement | null>(null);
  const today = useRealDate();

  useEffect(() => {
    if (!startOpen) {
      return;
    }
    const onPointerDown = (e: MouseEvent) => {
      if (startContainerRef.current && !startContainerRef.current.contains(e.target as Node)) {
        setStartOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStartOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [startOpen]);

  const unreadCounts = getUnreadCounts(sim);
  const pendingCount = getPendingTaskCount(sim);
  const diffConfig = DIFFICULTY_CONFIG[sim.difficulty];
  const modifierConfig = SHIFT_MODIFIER_CONFIG[sim.modifier];
  const hasShiftModifier = sim.modifier !== 'standard';
  const kpiTier = getKpiTier(sim.kpiScore);
  const period = getWorkdayPeriod(sim.shiftMinutes);
  const isOverflowing = pendingCount > diffConfig.backlogThreshold;
  const dndActive = sim.tools.dnd.activeRemainingSec > 0;

  const shortKpiLabel = kpiTier.id === 'exceeds' ? 'Exceeds' : kpiTier.label;

  const handleAppIconClick = (app: AppId) => {
    playSubtleClick();
    setStartOpen(false);
    const win = windows[app];
    if (win.isOpen && !win.isMinimized && focusedApp === app) {
      minimizeApp(app);
      return;
    }
    focusApp(app);
  };

  return (
    <footer className="win11-acrylic fixed right-0 bottom-0 left-0 z-[900] flex h-12 select-none items-center justify-between border-t border-slate-300/80 px-2.5 text-slate-800">
      <div className="flex min-w-0 max-w-[420px] items-center gap-1.5 overflow-hidden">
        <button
          type="button"
          onClick={() => {
            playSubtleClick();
            focusApp('workhub');
          }}
          title={
            hasShiftModifier
              ? `${period.label} — ${diffConfig.displayTitle} (${modifierConfig.label})`
              : `${period.label} — ${diffConfig.displayTitle}`
          }
          className="flex shrink-0 items-center gap-2 rounded-md px-2.5 py-1 text-left transition-colors hover:bg-white/70"
        >
          <CalendarClock className="h-4 w-4 shrink-0 text-[#0078D4]" />
          <div className="hidden leading-tight sm:block">
            <div className="text-[11px] font-semibold text-slate-800">{period.label}</div>
            <div className="text-[10px] text-slate-500">
              <span>{diffConfig.displayTitle}</span>
              {hasShiftModifier && (
                <span className="font-medium" style={{ color: modifierConfig.badgeColor }}>
                  {' · '}
                  {modifierConfig.shortLabel}
                </span>
              )}
            </div>
          </div>
        </button>

        {sim.activeBuffs.length > 0 && (
          <div className="hidden min-w-0 items-center gap-1 overflow-hidden md:flex">
            {sim.activeBuffs.map((buff) =>
              renderBuffPill(buff, () => {
                playSubtleClick();
                focusApp('workhub');
              })
            )}
          </div>
        )}
      </div>

      <div ref={startContainerRef} className="relative flex items-center gap-1">
        {startOpen && (
          <div className="win11-acrylic-card win11-window-shadow absolute bottom-14 left-1/2 z-[920] w-[360px] -translate-x-1/2 rounded-xl border border-slate-300/90 text-slate-800">
            <div className="border-b border-slate-200/90 px-4 py-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-slate-900">James McCloud</div>
                  <div className="text-xs text-slate-500">
                    {diffConfig.displayTitle} • {period.label}
                  </div>
                  {hasShiftModifier && (
                    <span
                      title={modifierConfig.subtitle}
                      className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700"
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: modifierConfig.badgeColor }}
                      />
                      <span>{modifierConfig.shortLabel}</span>
                      {modifierConfig.scoreMultiplier > 1 && (
                        <span className="font-mono font-semibold text-slate-900">
                          {modifierConfig.scoreMultiplier.toFixed(2)}x
                        </span>
                      )}
                    </span>
                  )}
                </div>
                <span
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: kpiTier.badgeColor }}
                  />
                  {shortKpiLabel}
                </span>
              </div>
            </div>

            <div className="space-y-3 p-4">
              <div>
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Pinned Workspace Apps
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {APP_ORDER.map((app) => {
                    const meta = APP_REGISTRY[app];
                    return (
                      <button
                        key={app}
                        type="button"
                        onClick={() => {
                          playSubtleClick();
                          focusApp(app);
                          setStartOpen(false);
                        }}
                        className="flex flex-col items-center gap-1 rounded-lg border border-transparent px-1.5 py-2 text-center transition-colors hover:border-slate-200 hover:bg-slate-100/90"
                      >
                        <AppIcon app={app} size={22} />
                        <span className="text-[11px] font-medium leading-tight text-slate-700">
                          {meta.shortLabel}
                        </span>
                        <span className="font-mono text-[9px] text-slate-400">
                          Ctrl+{meta.shortcutKey}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200/90 bg-slate-50/90 p-3">
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                  <Keyboard className="h-3.5 w-3.5 text-[#0078D4]" />
                  <span>Keyboard Shortcuts</span>
                </div>
                <dl className="space-y-1 text-[11px] text-slate-600">
                  <div className="flex items-center justify-between">
                    <dt>Switch / open apps</dt>
                    <dd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                      Ctrl + 1..7
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt>Cycle open windows</dt>
                    <dd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                      Alt + Tab / Alt + Q
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt>Send mail / confirm</dt>
                    <dd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                      Ctrl + Enter
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200/90 bg-slate-100/70 px-4 py-2.5 rounded-b-xl">
              <span className="text-[11px] text-slate-500">WorkHub 365 Desktop</span>
              <button
                type="button"
                onClick={() => {
                  playSubtleClick();
                  setStartOpen(false);
                  returnToLockScreen();
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out / End Shift</span>
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          aria-label="Start Menu"
          aria-expanded={startOpen}
          onClick={() => {
            playSubtleClick();
            setStartOpen((prev) => !prev);
          }}
          className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
            startOpen
              ? 'bg-white/90 shadow-2xs ring-1 ring-slate-300/80'
              : 'hover:bg-white/65'
          }`}
        >
          <WindowsLogoIcon size={18} />
        </button>

        {APP_ORDER.map((app) => {
          const meta = APP_REGISTRY[app];
          const win = windows[app];
          const isFocused = focusedApp === app && win.isOpen && !win.isMinimized;
          const unread = isTaskApp(app) ? unreadCounts[app] : 0;

          return (
            <button
              key={app}
              type="button"
              title={`${meta.title} (Ctrl+${meta.shortcutKey})`}
              aria-label={meta.title}
              onClick={() => handleAppIconClick(app)}
              className={`relative flex h-9 w-10 items-center justify-center rounded-md transition-colors ${
                isFocused
                  ? 'bg-white/90 shadow-2xs ring-1 ring-slate-300/70'
                  : win.isOpen
                    ? 'bg-white/45 hover:bg-white/75'
                    : 'hover:bg-white/65'
              }`}
            >
              <AppIcon app={app} size={20} />

              {unread > 0 && (
                <span className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C42B1C] px-1 text-[10px] font-semibold leading-none text-white shadow-xs">
                  {unread}
                </span>
              )}

              {win.isOpen && (
                <span
                  className={`absolute bottom-0.5 rounded-full transition-all ${
                    isFocused
                      ? 'h-[3px] w-4 bg-[#0078D4]'
                      : 'h-[3px] w-1.5 bg-slate-500'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            playSubtleClick();
            focusApp('workhub');
          }}
          title={`WorkHub KPI: ${Math.round(sim.kpiScore)}/100 (${kpiTier.label}) — Pending Queue ${pendingCount}/${diffConfig.backlogThreshold}`}
          className="flex items-center gap-2 rounded-md border border-slate-300/70 bg-white/75 px-2.5 py-1 text-xs transition-colors hover:bg-white"
        >
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: kpiTier.badgeColor }}
          />
          <span className="font-semibold text-slate-800">{shortKpiLabel}</span>
          <span className="text-slate-300">|</span>
          <span
            className={`font-medium ${
              isOverflowing ? 'text-[#A4262C]' : 'text-slate-600'
            }`}
          >
            Queue {pendingCount}/{diffConfig.backlogThreshold}
          </span>
          {dndActive && (
            <span className="inline-flex items-center gap-1 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
              <BellOff className="h-3 w-3" />
              {Math.ceil(sim.tools.dnd.activeRemainingSec)}s
            </span>
          )}
        </button>

        <button
          type="button"
          aria-label={muted ? 'Unmute system audio' : 'Mute system audio'}
          title={muted ? 'Audio Muted (Click to unmute)' : 'System Audio On (Click to mute)'}
          onClick={toggleMuted}
          className="flex h-8 w-8 items-center justify-center rounded-md text-slate-700 transition-colors hover:bg-white/70"
        >
          {muted ? <VolumeX className="h-4 w-4 text-slate-500" /> : <Volume2 className="h-4 w-4" />}
        </button>

        <div className="flex flex-col items-end justify-center rounded-md px-2 py-0.5 text-right leading-tight hover:bg-white/60">
          <span className="text-xs font-medium tabular-nums text-slate-900">
            {formatShiftTime(sim.shiftMinutes)}
          </span>
          <span className="text-[10px] text-slate-600">{formatRealTaskbarDate(today)}</span>
        </div>
      </div>
    </footer>
  );
}
