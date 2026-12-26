import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bookmark,
  Calendar,
  CheckCircle2,
  Clock,
  GripVertical,
  Lock,
  RotateCw,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  CALENDAR_DAYS,
  CALENDAR_DAY_LABELS,
  CALENDAR_HOURS,
  POLYOMINO_SHAPES,
  type CalendarBlockColor,
  type CalendarRotation,
  type CalendarTask,
  type PolyominoShapeId,
} from '../../domain/types';
import {
  formatHourRow,
  formatShiftTime,
  rotateShapeCells,
  validateCalendarPiecePlacement,
} from '../../engine/simulation';
import { useDesktopStore } from '../../store/desktopStore';
import { useGameStore } from '../../store/gameStore';

const CELL_HEIGHT_PX = 46;
const DAY_INDICES = Array.from({ length: CALENDAR_DAYS }, (_, i) => i);
const HOUR_INDICES = Array.from({ length: CALENDAR_HOURS }, (_, i) => i);
const AXIS_HOUR_INDICES = Array.from({ length: CALENDAR_HOURS + 1 }, (_, i) => i);

interface BlockToneStyle {
  bg: string;
  border: string;
  accentBorder: string;
  text: string;
  subtext: string;
  tileBg: string;
}

const BLOCK_TONES: Record<CalendarBlockColor, BlockToneStyle> = {
  blue: {
    bg: 'bg-[#EFF6FC]',
    border: 'border-[#C7E0F4]',
    accentBorder: 'border-l-[#0078D4]',
    text: 'text-[#0F3F6B]',
    subtext: 'text-[#2B6CB0]',
    tileBg: 'bg-[#0078D4]',
  },
  teal: {
    bg: 'bg-[#E6F4F4]',
    border: 'border-[#B6DFDF]',
    accentBorder: 'border-l-[#038387]',
    text: 'text-[#0E4A4D]',
    subtext: 'text-[#038387]',
    tileBg: 'bg-[#038387]',
  },
  indigo: {
    bg: 'bg-[#EEF0FB]',
    border: 'border-[#C7CCF0]',
    accentBorder: 'border-l-[#4F46E5]',
    text: 'text-[#2E2A72]',
    subtext: 'text-[#4F46E5]',
    tileBg: 'bg-[#4F46E5]',
  },
  amber: {
    bg: 'bg-[#FFF6E0]',
    border: 'border-[#F2D398]',
    accentBorder: 'border-l-[#CA8A04]',
    text: 'text-[#6E4900]',
    subtext: 'text-[#9A6700]',
    tileBg: 'bg-[#CA8A04]',
  },
  emerald: {
    bg: 'bg-[#E6F4EA]',
    border: 'border-[#B7DFC2]',
    accentBorder: 'border-l-[#107C41]',
    text: 'text-[#0B5A2E]',
    subtext: 'text-[#107C41]',
    tileBg: 'bg-[#107C41]',
  },
  slate: {
    bg: 'bg-[#F3F2F1]',
    border: 'border-[#D2D0CE]',
    accentBorder: 'border-l-[#605E5C]',
    text: 'text-[#323130]',
    subtext: 'text-[#605E5C]',
    tileBg: 'bg-[#605E5C]',
  },
  rose: {
    bg: 'bg-[#FDF0F2]',
    border: 'border-[#F1C1C9]',
    accentBorder: 'border-l-[#C4314B]',
    text: 'text-[#7D1828]',
    subtext: 'text-[#A4262C]',
    tileBg: 'bg-[#C4314B]',
  },
};

interface MiniPolyominoPreviewProps {
  shapeId: PolyominoShapeId;
  rotation: CalendarRotation;
  color: CalendarBlockColor;
}

function MiniPolyominoPreview({ shapeId, rotation, color }: MiniPolyominoPreviewProps) {
  const cells = useMemo(
    () => rotateShapeCells(POLYOMINO_SHAPES[shapeId], rotation),
    [shapeId, rotation]
  );

  const dims = useMemo(() => {
    let maxCol = 0;
    let maxRow = 0;
    const occupied = new Set<string>();
    for (const cell of cells) {
      if (cell.col > maxCol) {
        maxCol = cell.col;
      }
      if (cell.row > maxRow) {
        maxRow = cell.row;
      }
      occupied.add(`${cell.row}:${cell.col}`);
    }
    return { cols: maxCol + 1, rows: maxRow + 1, occupied };
  }, [cells]);

  const tone = BLOCK_TONES[color];
  const tilePx = Math.max(dims.cols, dims.rows) >= 4 ? 8 : 9;

  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded border border-[#EDEBE9] bg-[#FAF9F8] p-1">
      <div
        className="grid gap-[2px]"
        style={{
          gridTemplateColumns: `repeat(${dims.cols}, ${tilePx}px)`,
          gridTemplateRows: `repeat(${dims.rows}, ${tilePx}px)`,
        }}
      >
        {Array.from({ length: dims.rows * dims.cols }, (_, idx) => {
          const r = Math.floor(idx / dims.cols);
          const c = idx % dims.cols;
          const active = dims.occupied.has(`${r}:${c}`);
          return (
            <span
              key={idx}
              style={{ width: tilePx, height: tilePx }}
              className={
                active ? `rounded-[2px] ${tone.tileBg} shadow-2xs` : undefined
              }
            />
          );
        })}
      </div>
    </div>
  );
}

function getTaskDisplayChips(task: CalendarTask): string[] {
  if (task.constraintChips && task.constraintChips.length > 0) {
    return task.constraintChips.filter((chip) => chip.toUpperCase() !== 'VIP');
  }
  return task.constraintLabel ? [task.constraintLabel] : [];
}

function getConstraintChipClasses(chip: string): string {
  const lower = chip.toLowerCase();
  if (lower.startsWith('locked')) {
    return 'border-[#C8C6C4] bg-[#EDEBE9] text-[#323130] font-semibold';
  }
  if (lower.includes('buffer')) {
    return 'border-[#C7CCF0] bg-[#EEF0FB] text-[#3730A3] font-semibold';
  }
  if (lower.startsWith('no ') && !lower.includes('12 pm') && !lower.includes('lunch')) {
    return 'border-[#F2D398] bg-[#FFF4CE] text-[#7A4B00] font-semibold';
  }
  return 'border-[#B6DFDF] bg-[#E6F4F4] text-[#0E4A4D] font-medium';
}

function ConstraintChipList({ task }: { task: CalendarTask }) {
  const chips = getTaskDisplayChips(task);
  if (chips.length === 0) {
    return null;
  }
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1">
      {chips.map((chip) => {
        const isLockedChip = chip.toLowerCase().startsWith('locked');
        return (
          <span
            key={chip}
            className={`inline-flex items-center gap-0.5 rounded border px-1.5 py-0.5 text-[10px] leading-tight ${getConstraintChipClasses(
              chip
            )}`}
          >
            {isLockedChip && <Lock className="h-2.5 w-2.5 shrink-0" />}
            <span>{chip}</span>
          </span>
        );
      })}
    </div>
  );
}

function formatLineClearPreviewMessage(
  clearedRows: readonly number[],
  clearedCols: readonly number[]
): string {
  const total = clearedRows.length + clearedCols.length;
  if (total === 1) {
    if (clearedCols.length === 1) {
      return 'Drop here to finalize Full Day (+320 pts, +5.5 KPI)!';
    }
    return 'Drop here to finalize Hour Row (+180 pts, +3 KPI)!';
  }
  if (total === 2) {
    return 'DOUBLE LINE CLEAR (+480 pts, +7 KPI)!';
  }
  return `TRIPLE+ LINE CLEAR (${total} lines · +800 pts, +10 KPI)!`;
}

interface FeedbackErrorState {
  message: string;
  kpiDelta?: number;
}

interface NoticeBannerState {
  kind: 'celebration' | 'purge';
  message: string;
}

export function CalendarApp() {
  const sim = useGameStore((s) => s.sim);
  const submitCalendarPiece = useGameStore((s) => s.submitCalendarPiece);
  const rotateCalendarInvite = useGameStore((s) => s.rotateCalendarInvite);
  const toggleHoldCalendarInvite = useGameStore((s) => s.toggleHoldCalendarInvite);
  const focusedApp = useDesktopStore((s) => s.focusedApp);

  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [hoverCoord, setHoverCoord] = useState<{ col: number; row: number } | null>(null);
  const [feedbackError, setFeedbackError] = useState<FeedbackErrorState | null>(null);
  const [noticeBanner, setNoticeBanner] = useState<NoticeBannerState | null>(null);

  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const showVisualGuides =
    sim.difficulty === 'intern' || sim.onboardingStep === 'calendar_intro';

  const calendarTasks = useMemo(
    () => sim.tasks.filter((t): t is CalendarTask => t.app === 'calendar'),
    [sim.tasks]
  );

  const allPendingInvites = useMemo(
    () =>
      calendarTasks
        .filter((t) => t.status === 'pending')
        .sort((a, b) => a.dueAtMin - b.dueAtMin),
    [calendarTasks]
  );

  const heldTask = useMemo(
    () =>
      sim.heldCalendarTaskId
        ? allPendingInvites.find((t) => t.id === sim.heldCalendarTaskId) ?? null
        : null,
    [sim.heldCalendarTaskId, allPendingInvites]
  );

  const queueInvites = useMemo(
    () => allPendingInvites.filter((t) => t.id !== heldTask?.id),
    [allPendingInvites, heldTask?.id]
  );

  const scheduledInvites = useMemo(
    () => [...calendarTasks.filter((t) => t.status === 'completed')].reverse(),
    [calendarTasks]
  );

  const selectedTask = useMemo(() => {
    const activeId = draggingTaskId ?? selectedTaskId;
    if (activeId) {
      const match = allPendingInvites.find((t) => t.id === activeId);
      if (match) {
        return match;
      }
    }
    return queueInvites[0] ?? heldTask ?? null;
  }, [draggingTaskId, selectedTaskId, allPendingInvites, queueInvites, heldTask]);

  useEffect(() => {
    if (selectedTask && selectedTask.id !== selectedTaskId && !draggingTaskId) {
      setSelectedTaskId(selectedTask.id);
    } else if (!selectedTask && selectedTaskId !== null) {
      setSelectedTaskId(null);
    }
  }, [selectedTask, selectedTaskId, draggingTaskId]);

  useEffect(() => {
    setFeedbackError(null);
    setHoverCoord(null);
  }, [selectedTask?.id]);

  const holdDisabledReason = useMemo(() => {
    if (!selectedTask) {
      return 'No pending invite selected.';
    }
    if (selectedTask.priority === 'vip') {
      return 'VIP invites cannot be placed on Tentative Hold.';
    }
    if (sim.calendarHoldLocked) {
      return 'Hold is locked until you place your next meeting.';
    }
    return null;
  }, [selectedTask, sim.calendarHoldLocked]);

  const handleHoldToggle = useCallback(
    (targetId: string) => {
      const target = allPendingInvites.find((t) => t.id === targetId);
      if (!target || target.priority === 'vip' || sim.calendarHoldLocked) {
        return;
      }
      const prevHeldId = sim.heldCalendarTaskId;
      const result = toggleHoldCalendarInvite(targetId);
      if (!result.changed) {
        return;
      }
      setFeedbackError(null);

      if (prevHeldId === targetId) {
        setSelectedTaskId(targetId);
        return;
      }

      const nextPending = result.state.tasks
        .filter((t): t is CalendarTask => t.app === 'calendar' && t.status === 'pending')
        .sort((a, b) => a.dueAtMin - b.dueAtMin);

      if (prevHeldId && nextPending.some((t) => t.id === prevHeldId)) {
        setSelectedTaskId(prevHeldId);
        return;
      }

      const nextQueue = nextPending.find((t) => t.id !== result.heldTaskId);
      setSelectedTaskId(nextQueue?.id ?? targetId);
    },
    [allPendingInvites, sim.calendarHoldLocked, sim.heldCalendarTaskId, toggleHoldCalendarInvite]
  );

  useEffect(() => {
    if (focusedApp !== 'calendar' || !selectedTask) {
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }
      const target = e.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        if (!selectedTask.rotationLocked) {
          rotateCalendarInvite(selectedTask.id);
        }
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        if (!holdDisabledReason) {
          handleHoldToggle(selectedTask.id);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusedApp, selectedTask, holdDisabledReason, rotateCalendarInvite, handleHoldToggle]);

  const groupAnchors = useMemo(() => {
    const anchors = new Map<string, string>();
    for (let row = 0; row < CALENDAR_HOURS; row += 1) {
      for (let col = 0; col < CALENDAR_DAYS; col += 1) {
        const cell = sim.calendarBoard[row]?.[col];
        if (cell && !anchors.has(cell.groupId)) {
          anchors.set(cell.groupId, `${row}:${col}`);
        }
      }
    }
    return anchors;
  }, [sim.calendarBoard]);

  const hoverValidation = useMemo(() => {
    if (!selectedTask || !hoverCoord) {
      return null;
    }
    return validateCalendarPiecePlacement(
      sim.calendarBoard,
      selectedTask,
      hoverCoord.col,
      hoverCoord.row,
      selectedTask.rotation
    );
  }, [sim.calendarBoard, selectedTask, hoverCoord]);

  const ghostCellKeys = useMemo(() => {
    const keys = new Set<string>();
    if (!hoverValidation) {
      return keys;
    }
    for (const cell of hoverValidation.cells) {
      keys.add(`${cell.row}:${cell.col}`);
    }
    return keys;
  }, [hoverValidation]);

  const clearedRowSet = useMemo(
    () => new Set(hoverValidation?.valid ? hoverValidation.clearedRows : []),
    [hoverValidation]
  );

  const clearedColSet = useMemo(
    () => new Set(hoverValidation?.valid ? hoverValidation.clearedCols : []),
    [hoverValidation]
  );

  const previewClearedLines = hoverValidation?.valid
    ? hoverValidation.clearedRows.length + hoverValidation.clearedCols.length
    : 0;

  const triggerNotice = (kind: 'celebration' | 'purge', message: string) => {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    setNoticeBanner({ kind, message });
    noticeTimerRef.current = window.setTimeout(() => {
      setNoticeBanner(null);
      noticeTimerRef.current = null;
    }, 3400);
  };

  const handlePlaceAtCell = (col: number, row: number, explicitTaskId?: string) => {
    const target = explicitTaskId
      ? allPendingInvites.find((t) => t.id === explicitTaskId) ?? selectedTask
      : selectedTask;
    if (!target) {
      return;
    }

    const result = submitCalendarPiece(target.id, col, row, target.rotation);
    if (!result.accepted) {
      setFeedbackError({
        message: result.reason ?? 'Cannot place meeting block here.',
        kpiDelta: result.kpiDelta,
      });
      return;
    }

    setFeedbackError(null);
    setHoverCoord(null);
    setDraggingTaskId(null);

    const purgeEvent = result.events.find(
      (e): e is Extract<typeof e, { kind: 'calendar_overbook_purge' }> =>
        e.kind === 'calendar_overbook_purge'
    );

    if (purgeEvent) {
      const purgedDays = purgeEvent.archivedCols
        .map((c) => CALENDAR_DAY_LABELS[c] ?? `Day ${c + 1}`)
        .join(', ');
      triggerNotice(
        'purge',
        `Overbook Purge: Calendar jammed — cleared ${purgedDays} (${purgeEvent.kpiDelta} KPI · Streak reset).`
      );
    } else if (result.linesCleared > 0) {
      const clearEvent = result.events.find(
        (e): e is Extract<typeof e, { kind: 'calendar_lines_cleared' }> =>
          e.kind === 'calendar_lines_cleared'
      );
      const bonusSummary = clearEvent
        ? `+${clearEvent.bonusPoints} pts, +${clearEvent.bonusKpi} KPI`
        : 'bonus awarded';
      triggerNotice(
        'celebration',
        `Schedule Finalized: ${result.linesCleared} line${
          result.linesCleared === 1 ? '' : 's'
        } cleared (${bonusSummary})!`
      );
    }

    const nextPending = result.state.tasks
      .filter((t): t is CalendarTask => t.app === 'calendar' && t.status === 'pending')
      .sort((a, b) => a.dueAtMin - b.dueAtMin);
    const nextNonHeld = nextPending.find((t) => t.id !== result.state.heldCalendarTaskId);
    setSelectedTaskId(nextNonHeld?.id ?? nextPending[0]?.id ?? null);
  };

  const selectedAngle = selectedTask ? selectedTask.rotation * 90 : 0;
  const isSelectedRotationLocked = Boolean(selectedTask?.rotationLocked);

  return (
    <div className="flex h-full flex-col bg-white text-[#201F1E] select-none font-sans text-[13px]">
      <div className="flex h-10 shrink-0 items-center justify-between bg-[#038387] px-3 text-white">
        <div className="flex items-center gap-2 min-w-0">
          <Calendar className="h-4 w-4 shrink-0 text-white/95" />
          <span className="truncate font-semibold tracking-tight">
            Calendar · Work Week (Mon–Fri)
          </span>
          <span className="shrink-0 rounded bg-white/15 px-1.5 py-0.5 text-[11px] font-medium text-white/95 tabular-nums">
            Lines Finalized: {sim.stats.calendarLinesCleared}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2 text-[11px] text-white/90 tabular-nums">
          <span>{allPendingInvites.length} pending</span>
          <span className="text-white/40">|</span>
          <span>{formatShiftTime(sim.shiftMinutes)}</span>
        </div>
      </div>

      <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-[#E1DFDD] bg-[#F3F2F1] px-2.5 text-[11.5px] text-[#323130]">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!selectedTask || isSelectedRotationLocked}
            title={
              isSelectedRotationLocked
                ? 'This meeting series has a locked orientation.'
                : 'Rotate meeting block 90° (R or Right-Click)'
            }
            onClick={() => {
              if (selectedTask && !selectedTask.rotationLocked) {
                rotateCalendarInvite(selectedTask.id);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded border border-[#C8C6C4] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#201F1E] shadow-2xs transition-colors hover:border-[#038387] hover:bg-[#F0F9F9] disabled:cursor-not-allowed disabled:border-[#E1DFDD] disabled:bg-[#F3F2F1] disabled:text-[#A19F9D] tabular-nums"
          >
            {isSelectedRotationLocked ? (
              <>
                <Lock className="h-3.5 w-3.5 text-[#605E5C]" />
                <span>Orientation Locked</span>
                <span className="rounded bg-[#EDEBE9] px-1 py-0.5 text-[10px] font-semibold text-[#605E5C]">
                  {selectedAngle}°
                </span>
              </>
            ) : (
              <>
                <RotateCw className="h-3.5 w-3.5 text-[#038387]" />
                <span>Rotate Series (R)</span>
                <span className="rounded bg-[#E6F4F4] px-1 py-0.5 text-[10px] font-semibold text-[#038387]">
                  {selectedAngle}°
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={!selectedTask || Boolean(holdDisabledReason)}
            title={holdDisabledReason ?? 'Park invite in Tentative Hold (timer keeps running)'}
            onClick={() => {
              if (selectedTask && !holdDisabledReason) {
                handleHoldToggle(selectedTask.id);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded border border-[#C8C6C4] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#201F1E] shadow-2xs transition-colors hover:border-[#038387] hover:bg-[#F0F9F9] disabled:cursor-not-allowed disabled:border-[#E1DFDD] disabled:bg-[#F3F2F1] disabled:text-[#A19F9D]"
          >
            <Bookmark className="h-3.5 w-3.5 text-[#038387]" />
            <span>
              {sim.calendarHoldLocked
                ? 'Hold Locked'
                : selectedTask?.priority === 'vip'
                  ? 'VIP (No Hold)'
                  : 'Tentative Hold (H)'}
            </span>
          </button>
        </div>

        <span className="hidden truncate text-[11px] text-[#605E5C] sm:inline">
          R / Right-Click: Rotate · Verify constraints before dropping (invalid drops cost KPI)
        </span>
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside className="flex w-72 shrink-0 flex-col border-r border-[#E1DFDD] bg-[#FAF9F8]">
          <div className="shrink-0 border-b border-[#E1DFDD] bg-[#F3F2F1]/70 p-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[10.5px] font-semibold tracking-wider text-[#605E5C] uppercase">
              <span>Tentative Hold</span>
              <span className="font-mono text-[10px] text-[#605E5C]">
                {sim.calendarHoldLocked ? 'LOCKED · PLACE 1' : 'H · TIMER ACTIVE'}
              </span>
            </div>

            {heldTask ? (
              <div
                draggable
                onClick={() => setSelectedTaskId(heldTask.id)}
                onDragStart={(e) => {
                  setDraggingTaskId(heldTask.id);
                  setSelectedTaskId(heldTask.id);
                  e.dataTransfer.setData('text/plain', heldTask.id);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onDragEnd={() => {
                  setDraggingTaskId(null);
                  setHoverCoord(null);
                }}
                className={`cursor-grab rounded border border-dashed p-2 transition-colors active:cursor-grabbing ${
                  selectedTask?.id === heldTask.id
                    ? 'border-[#038387] bg-[#F0F9F9]'
                    : 'border-[#038387]/60 bg-white hover:border-[#038387]'
                }`}
              >
                <div className="flex items-start gap-2">
                  <MiniPolyominoPreview
                    shapeId={heldTask.shapeId}
                    rotation={heldTask.rotation}
                    color={heldTask.color}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <span className="truncate text-[12px] font-semibold text-[#201F1E]">
                        {heldTask.title}
                      </span>
                      {heldTask.rotationLocked && (
                        <Lock className="h-3 w-3 shrink-0 text-[#605E5C]" />
                      )}
                    </div>
                    <div className="truncate text-[10.5px] text-[#605E5C]">
                      {heldTask.organizer}
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-1">
                      <span
                        className={`text-[10px] tabular-nums ${
                          heldTask.dueAtMin - sim.shiftMinutes <= 20
                            ? 'font-semibold text-[#A4262C]'
                            : 'text-[#605E5C]'
                        }`}
                      >
                        Due {formatShiftTime(heldTask.dueAtMin)}
                      </span>
                      <button
                        type="button"
                        disabled={sim.calendarHoldLocked}
                        title={
                          sim.calendarHoldLocked
                            ? 'Place a meeting before swapping Hold again (you can still drag this card to the grid).'
                            : 'Swap back into active queue (H)'
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          handleHoldToggle(heldTask.id);
                        }}
                        className="rounded border border-[#038387]/40 bg-[#E6F4F4] px-1.5 py-0.5 text-[10px] font-semibold text-[#038387] transition-colors hover:bg-[#038387] hover:text-white disabled:cursor-not-allowed disabled:border-[#E1DFDD] disabled:bg-[#F3F2F1] disabled:text-[#A19F9D]"
                      >
                        {sim.calendarHoldLocked ? 'Locked' : 'Swap In (H)'}
                      </button>
                    </div>
                  </div>
                </div>
                <ConstraintChipList task={heldTask} />
              </div>
            ) : (
              <div className="rounded border border-dashed border-[#C8C6C4] bg-white/70 px-2.5 py-2.5 text-center text-[11px] text-[#605E5C]">
                Tentative Hold empty (H parks 1 non-VIP invite · SLA keeps ticking)
              </div>
            )}
          </div>

          <div className="flex h-8 shrink-0 items-center justify-between border-b border-[#EDEBE9] px-3 text-[11px] font-semibold text-[#605E5C]">
            <span>Incoming Scheduling Queue</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10.5px] tabular-nums ${
                queueInvites.length > 0
                  ? 'bg-[#038387] font-semibold text-white'
                  : 'text-[#605E5C]'
              }`}
            >
              {queueInvites.length}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
            {queueInvites.length === 0 ? (
              <div className="rounded border border-[#E1DFDD] bg-white px-3 py-5 text-center text-[#605E5C]">
                <CheckCircle2 className="mx-auto mb-1.5 h-5 w-5 text-[#107C41]" />
                <div className="text-[12px] font-medium text-[#323130]">
                  {heldTask ? 'Only Tentative Hold remaining' : 'No pending invites'}
                </div>
                <div className="mt-0.5 text-[11px]">
                  {heldTask
                    ? 'Click or drag your held invite directly onto the week.'
                    : 'All scheduling requests are placed.'}
                </div>
              </div>
            ) : (
              queueInvites.map((invite) => {
                const isSelected = selectedTask?.id === invite.id;
                const minsLeft = invite.dueAtMin - sim.shiftMinutes;
                const isUrgentDue = minsLeft <= 20;
                const isVip = invite.priority === 'vip';

                return (
                  <div
                    key={invite.id}
                    draggable
                    onClick={() => setSelectedTaskId(invite.id)}
                    onDragStart={(e) => {
                      setDraggingTaskId(invite.id);
                      setSelectedTaskId(invite.id);
                      e.dataTransfer.setData('text/plain', invite.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragEnd={() => {
                      setDraggingTaskId(null);
                      setHoverCoord(null);
                    }}
                    className={`cursor-grab rounded border p-2 transition-colors active:cursor-grabbing ${
                      isSelected
                        ? isVip
                          ? 'border-[#C4314B] border-l-[3px] bg-[#FDF0F2]/60 shadow-2xs'
                          : 'border-[#038387] border-l-[3px] bg-[#F0F9F9] shadow-2xs'
                        : isVip
                          ? 'border-[#F1C1C9] bg-[#FFF9FA] hover:border-[#C4314B]'
                          : 'border-[#E1DFDD] bg-white hover:border-[#C8C6C4]'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <MiniPolyominoPreview
                        shapeId={invite.shapeId}
                        rotation={invite.rotation}
                        color={invite.color}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <GripVertical className="h-3.5 w-3.5 shrink-0 text-[#A19F9D]" />
                          <span className="truncate text-[12px] font-semibold text-[#201F1E]">
                            {invite.title}
                          </span>
                          {isVip && (
                            <span className="shrink-0 rounded bg-[#C4314B] px-1 py-0.5 text-[9px] font-bold tracking-wide text-white uppercase">
                              VIP
                            </span>
                          )}
                          {invite.rotationLocked && (
                            <Lock
                              className="h-3 w-3 shrink-0 text-[#605E5C]"
                              aria-label="Orientation locked"
                            />
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-1 text-[10.5px] text-[#605E5C]">
                          <span className="inline-flex min-w-0 items-center gap-1 truncate">
                            <Users className="h-3 w-3 shrink-0" />
                            <span className="truncate">{invite.organizer}</span>
                          </span>
                        </div>
                        <div
                          className={`mt-0.5 inline-flex items-center gap-1 text-[10.5px] tabular-nums ${
                            isUrgentDue
                              ? 'font-semibold text-[#A4262C]'
                              : 'text-[#605E5C]'
                          }`}
                        >
                          <Clock className="h-3 w-3 shrink-0" />
                          <span>Due {formatShiftTime(invite.dueAtMin)}</span>
                        </div>
                      </div>
                    </div>

                    <ConstraintChipList task={invite} />
                  </div>
                );
              })
            )}

            {scheduledInvites.length > 0 && (
              <div className="pt-2">
                <div className="mb-1.5 px-1 text-[10.5px] font-semibold tracking-wider text-[#605E5C] uppercase">
                  Scheduled ({scheduledInvites.length})
                </div>
                <div className="space-y-1">
                  {scheduledInvites.map((invite) => (
                    <div
                      key={invite.id}
                      className="flex items-center justify-between gap-2 rounded border border-[#EDEBE9] bg-white px-2.5 py-1.5 text-[11px]"
                    >
                      <div className="flex min-w-0 items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#038387]" />
                        <span className="truncate font-medium text-[#323130]">
                          {invite.title}
                        </span>
                      </div>
                      <span className="shrink-0 text-[10px] text-[#605E5C]">
                        Placed
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col bg-white">
          {noticeBanner ? (
            <div
              className={`flex shrink-0 items-center gap-2 border-b px-3 py-1.5 text-[12px] font-semibold ${
                noticeBanner.kind === 'purge'
                  ? 'border-[#F1707B]/60 bg-[#FDE7E9] text-[#A4262C]'
                  : 'border-[#9FD89F] bg-[#DFF6DD] text-[#0B5A2E]'
              }`}
            >
              {noticeBanner.kind === 'purge' ? (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#A4262C]" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#107C41]" />
              )}
              <span>{noticeBanner.message}</span>
            </div>
          ) : feedbackError ? (
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#F1707B]/60 bg-[#FDE7E9] px-3 py-1.5 text-[12px] text-[#A4262C]">
              <span className="inline-flex min-w-0 items-center gap-2">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate font-medium">{feedbackError.message}</span>
              </span>
              {typeof feedbackError.kpiDelta === 'number' && feedbackError.kpiDelta < 0 && (
                <span className="shrink-0 rounded bg-[#A4262C] px-1.5 py-0.5 text-[10.5px] font-bold text-white tabular-nums">
                  {feedbackError.kpiDelta} KPI · Streak Reset
                </span>
              )}
            </div>
          ) : previewClearedLines > 0 && hoverValidation ? (
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#9FD89F] bg-[#DFF6DD] px-3 py-1.5 text-[12px] font-semibold text-[#0B5A2E]">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#107C41]" />
                {formatLineClearPreviewMessage(
                  hoverValidation.clearedRows,
                  hoverValidation.clearedCols
                )}
              </span>
              <span className="shrink-0 text-[11px] text-[#107C41]">
                Click or release to finalize
              </span>
            </div>
          ) : showVisualGuides &&
            hoverValidation &&
            !hoverValidation.valid &&
            hoverValidation.reason ? (
            <div className="flex shrink-0 items-center gap-2 border-b border-[#F1707B]/50 bg-[#FDE7E9]/85 px-3 py-1.5 text-[11.5px] text-[#A4262C]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate font-medium">{hoverValidation.reason}</span>
              {!isSelectedRotationLocked && (
                <span className="ml-auto shrink-0 text-[11px]">
                  Press R or right-click to rotate
                </span>
              )}
            </div>
          ) : selectedTask ? (
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[#D6ECEC] bg-[#F0F9F9] px-3 py-1.5 text-[11.5px] text-[#113D3F]">
              <span className="flex min-w-0 items-center gap-1.5 truncate">
                <span>Placing</span>
                <strong className="truncate font-semibold">{selectedTask.title}</strong>
                {selectedTask.priority === 'vip' && (
                  <span className="shrink-0 rounded bg-[#C4314B] px-1 py-0.5 text-[9px] font-bold text-white uppercase">
                    VIP
                  </span>
                )}
                <span className="text-[#038387]">·</span>
                <span className="truncate">{selectedTask.constraintLabel}</span>
              </span>
              <span className="shrink-0 text-[11px] text-[#038387]">
                {isSelectedRotationLocked
                  ? 'Orientation locked · Click or drop on grid'
                  : 'Click or drop on grid · Right-click rotates'}
              </span>
            </div>
          ) : (
            <div className="flex shrink-0 items-center border-b border-[#EDEBE9] bg-[#FAF9F8] px-3 py-1.5 text-[11.5px] text-[#605E5C]">
              Work-week calendar is up to date.
            </div>
          )}

          <div className="flex-1 overflow-auto px-3 py-3">
            <div className="min-w-[460px]">
              <div className="flex">
                <div className="w-[68px] shrink-0" />
                <div className="grid flex-1 grid-cols-5 border-t border-r border-l border-[#D2D0CE] bg-[#FAF9F8]">
                  {CALENDAR_DAY_LABELS.map((dayLabel, col) => {
                    const hasDayRestriction =
                      showVisualGuides && Boolean(selectedTask?.allowedDays);
                    const isAllowedDay =
                      !hasDayRestriction || selectedTask!.allowedDays!.includes(col);
                    const isPreviewClearedCol = clearedColSet.has(col);

                    return (
                      <div
                        key={dayLabel}
                        className={`flex h-8 items-center justify-center border-r border-b border-[#D2D0CE] text-[12px] last:border-r-0 transition-colors ${
                          isPreviewClearedCol
                            ? 'bg-[#DFF6DD] font-semibold text-[#0B5A2E]'
                            : hasDayRestriction && isAllowedDay
                              ? 'border-b-2 border-b-[#038387] bg-[#E6F4F4] font-semibold text-[#038387]'
                              : hasDayRestriction && !isAllowedDay
                                ? 'bg-[#F3F2F1] font-normal text-[#A19F9D]'
                                : 'font-semibold text-[#323130]'
                        }`}
                      >
                        {dayLabel}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex">
                <div
                  className="relative w-[68px] shrink-0 pr-2 text-right tabular-nums"
                  style={{ height: CALENDAR_HOURS * CELL_HEIGHT_PX }}
                >
                  {AXIS_HOUR_INDICES.map((row) => {
                    const showHourGuide =
                      showVisualGuides && Boolean(selectedTask?.allowedHours);
                    const isAllowedHour =
                      !showHourGuide ||
                      selectedTask!.allowedHours!.includes(row) ||
                      (row === CALENDAR_HOURS &&
                        selectedTask!.allowedHours!.includes(CALENDAR_HOURS - 1));

                    return (
                      <div
                        key={row}
                        style={{ top: row * CELL_HEIGHT_PX }}
                        className={`absolute right-2 -translate-y-1/2 text-[10.5px] leading-none ${
                          showHourGuide
                            ? isAllowedHour
                              ? 'font-semibold text-[#038387]'
                              : 'text-[#A19F9D]'
                            : 'font-medium text-[#605E5C]'
                        }`}
                      >
                        {formatHourRow(row)}
                      </div>
                    );
                  })}
                </div>

                <div
                  className="grid flex-1 grid-cols-5 border-r border-b border-l border-[#D2D0CE]"
                  style={{ height: CALENDAR_HOURS * CELL_HEIGHT_PX }}
                  onMouseLeave={() => setHoverCoord(null)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    if (selectedTask && !selectedTask.rotationLocked) {
                      rotateCalendarInvite(selectedTask.id);
                    }
                  }}
                >
                  {HOUR_INDICES.map((row) =>
                    DAY_INDICES.map((col) => {
                      const cell = sim.calendarBoard[row]?.[col] ?? null;
                      const cellKey = `${row}:${col}`;
                      const isGhost = ghostCellKeys.has(cellKey);
                      const isGhostValid = Boolean(hoverValidation?.valid);
                      const isClearPreview =
                        clearedRowSet.has(row) || clearedColSet.has(col);

                      const restrictedDay =
                        showVisualGuides &&
                        selectedTask?.allowedDays !== undefined &&
                        !selectedTask.allowedDays.includes(col);
                      const restrictedHour =
                        showVisualGuides &&
                        selectedTask?.allowedHours !== undefined &&
                        !selectedTask.allowedHours.includes(row);
                      const isRestricted = restrictedDay || restrictedHour;

                      const tone = cell ? BLOCK_TONES[cell.color] : null;
                      const isAnchor =
                        cell !== null && groupAnchors.get(cell.groupId) === cellKey;

                      const sameTop =
                        cell !== null &&
                        sim.calendarBoard[row - 1]?.[col]?.groupId === cell.groupId;
                      const sameBottom =
                        cell !== null &&
                        sim.calendarBoard[row + 1]?.[col]?.groupId === cell.groupId;
                      const sameLeft =
                        cell !== null &&
                        sim.calendarBoard[row]?.[col - 1]?.groupId === cell.groupId;
                      const sameRight =
                        cell !== null &&
                        sim.calendarBoard[row]?.[col + 1]?.groupId === cell.groupId;

                      return (
                        <div
                          key={cellKey}
                          style={{ height: CELL_HEIGHT_PX }}
                          onMouseEnter={() => {
                            if (selectedTask) {
                              setHoverCoord({ col, row });
                            }
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'move';
                            if (
                              !hoverCoord ||
                              hoverCoord.col !== col ||
                              hoverCoord.row !== row
                            ) {
                              setHoverCoord({ col, row });
                            }
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            const droppedId =
                              e.dataTransfer.getData('text/plain') || undefined;
                            handlePlaceAtCell(col, row, droppedId);
                          }}
                          onClick={() => handlePlaceAtCell(col, row)}
                          className={`relative box-border overflow-hidden transition-colors ${
                            col < CALENDAR_DAYS - 1 ? 'border-r border-[#E1DFDD]' : ''
                          } ${row < CALENDAR_HOURS - 1 ? 'border-b border-[#E1DFDD]' : ''} ${
                            selectedTask ? 'cursor-pointer' : ''
                          } ${
                            isRestricted && !cell ? 'bg-[#F3F2F1]/80' : 'bg-white'
                          }`}
                        >
                          {cell && tone && (
                            <div
                              className={`pointer-events-none absolute inset-0 flex flex-col justify-start px-1.5 py-1 ${tone.bg} ${
                                !sameLeft ? `border-l-[3px] ${tone.accentBorder}` : ''
                              } ${!sameTop ? `border-t ${tone.border}` : ''} ${
                                !sameBottom ? `border-b ${tone.border}` : ''
                              } ${!sameRight ? `border-r ${tone.border}` : ''}`}
                            >
                              {isAnchor && (
                                <>
                                  <div
                                    className={`truncate text-[10.5px] font-semibold leading-tight ${tone.text}`}
                                  >
                                    {cell.title}
                                  </div>
                                  <div
                                    className={`mt-0.5 flex items-center gap-1 truncate text-[9.5px] leading-tight ${tone.subtext}`}
                                  >
                                    <span className="truncate">{cell.organizer}</span>
                                    {cell.fixed && (
                                      <span className="shrink-0 rounded bg-[#E1DFDD] px-1 text-[8.5px] font-semibold text-[#323130] uppercase">
                                        Fixed
                                      </span>
                                    )}
                                  </div>
                                </>
                              )}
                            </div>
                          )}

                          {isClearPreview && (
                            <div className="pointer-events-none absolute inset-0 z-10 bg-[#DFF6DD]/55 ring-1 ring-inset ring-[#107C41]/70" />
                          )}

                          {isGhost && (
                            <div
                              className={`pointer-events-none absolute inset-[1px] z-20 rounded-[2px] ${
                                showVisualGuides
                                  ? isGhostValid
                                    ? 'border-2 border-[#107C41] bg-[#DFF6DD]/75'
                                    : 'border-2 border-dashed border-[#A4262C] bg-[#FDE7E9]/80'
                                  : 'border-2 border-[#038387] bg-[#038387]/15'
                              }`}
                            />
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
