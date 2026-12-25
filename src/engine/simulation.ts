import {
  CALENDAR_DAYS,
  CALENDAR_HOURS,
  DIFFICULTY_CONFIG,
  INITIAL_KPI_SCORE,
  KPI_TIERS,
  POLYOMINO_SHAPES,
  SHIFT_DURATION_MINUTES,
  SHIFT_MODIFIER_CONFIG,
  SHIFT_START_HOUR,
  SLIDE_SNAP_TOLERANCE_PX,
  WORKDAY_SCHEDULE,
  formatHourRow,
  rotateShapeCells,
  type ActiveBuff,
  type CalendarBoardCell,
  type CalendarRotation,
  type CalendarTask,
  type CellOffset,
  type ChatReplyQuality,
  type ChatTask,
  type DifficultyId,
  type KpiTierConfig,
  type MailTask,
  type OfficeTask,
  type OnboardingStepId,
  type ScheduledSurprise,
  type SheetTask,
  type ShiftGrade,
  type ShiftModifierId,
  type ShiftStats,
  type SimulationEvent,
  type SimulationState,
  type SlideFixPayload,
  type SlideTask,
  type SurpriseEventKind,
  type TaskAppId,
  type ToolId,
  type ToolState,
  type WorkdayPeriodConfig,
} from '../domain/types';
import {
  CALENDAR_TEMPLATES,
  CHAT_TRIAGE_TEMPLATES,
  CROSS_APP_CHAT_TEMPLATES,
  INITIAL_FIXED_CALENDAR_CELLS,
  MAIL_TEMPLATES,
  SHEET_TEMPLATES,
  SLIDE_TEMPLATES,
  createOnboardingCalendarTask,
  createOnboardingChatTask,
  createOnboardingMailTask,
  createOnboardingSheetTask,
  createOnboardingSlideTask,
} from './contentBank';

export { formatHourRow, rotateShapeCells };

export type Rng = () => number;

export interface MailCompletionMetrics {
  wpm: number;
  charsTyped: number;
  typos: number;
}

export interface SimulationStepResult {
  state: SimulationState;
  events: SimulationEvent[];
}

export interface MailPhishingResult extends SimulationStepResult {
  accepted: boolean;
  wasPhishing: boolean;
  reason?: string;
}

export interface SheetFixResult extends SimulationStepResult {
  accepted: boolean;
  completed: boolean;
}

export interface CalendarPieceValidation {
  valid: boolean;
  reason?: string;
  cells: CellOffset[];
  clearedRows: number[];
  clearedCols: number[];
}

export interface CalendarPlaceResult extends SimulationStepResult {
  accepted: boolean;
  reason?: string;
  linesCleared: number;
  clearedRows: number[];
  clearedCols: number[];
  autoArchivedCol?: number;
}

export interface CalendarHoldResult extends SimulationStepResult {
  heldTaskId: string | null;
  changed: boolean;
}

export interface ChatTriageResult extends SimulationStepResult {
  accepted: boolean;
  quality?: ChatReplyQuality;
}

export interface ChatCrossAppResult extends SimulationStepResult {
  accepted: boolean;
}

export interface SlideFixResult extends SimulationStepResult {
  accepted: boolean;
  completed: boolean;
  reason?: string;
}

export interface ToolActivationResult extends SimulationStepResult {
  activated: boolean;
  reason?: string;
  completedTaskId?: string;
}

export interface HazardPostponeResult extends SimulationStepResult {
  postponed: boolean;
}

export interface SurpriseResolveResult extends SimulationStepResult {
  resolved: boolean;
  choiceId: string;
  summary?: string;
}

const MAX_PENDING_TASKS = 10;
const HAZARD_DURATION_SEC = 25;
const HAZARD_REBOOT_KPI_PENALTY = 10;
const DND_DURATION_SEC = 30;
const DND_COOLDOWN_SEC = 40;
const QUICK_TEMPLATE_COOLDOWN_SEC = 15;
const COFFEE_BOOST_DURATION_SEC = 45;
const COFFEE_BOOST_SPAWN_PAUSE_SEC = 15;
const ALL_HANDS_BREATHER_DURATION_SEC = 25;
const SPOT_CHECK_BOUNTY_DURATION_SEC = 45;
const AUTO_ARCHIVE_OCCUPANCY_THRESHOLD = 24;

const SURPRISE_KINDS: readonly SurpriseEventKind[] = [
  'coffee_run',
  'all_hands_breather',
  'spot_check_bounty',
  'intern_relief',
  'vpn_reconnect',
];

const SURPRISE_MILESTONE_MINS: readonly number[] = [82, 168, 254, 340, 418];

function createEmptyStats(): ShiftStats {
  return {
    tasksCompleted: 0,
    tasksMissed: 0,
    emailsSent: 0,
    totalCharsTyped: 0,
    totalTypos: 0,
    peakWpm: 0,
    currentWpmSamples: [],
    sheetsAudited: 0,
    meetingsScheduled: 0,
    calendarLinesCleared: 0,
    chatsResolved: 0,
    crossAppResolved: 0,
    slidesPolished: 0,
    phishingCaught: 0,
    surprisesCompleted: 0,
    currentStreak: 0,
    bestStreak: 0,
    score: 0,
    hazardsPostponed: 0,
  };
}

function createInitialTools(difficulty: DifficultyId): Record<ToolId, ToolState> {
  const quickTemplateStartCharges =
    difficulty === 'intern' || difficulty === 'analyst' ? 2 : 1;
  return {
    dnd: {
      charges: 1,
      maxCharges: 3,
      activeRemainingSec: 0,
      cooldownRemainingSec: 0,
      streakProgress: 0,
      streakNeeded: 3,
    },
    quick_template: {
      charges: quickTemplateStartCharges,
      maxCharges: 3,
      activeRemainingSec: 0,
      cooldownRemainingSec: 0,
      streakProgress: 0,
      streakNeeded: 4,
    },
  };
}

export function createEmptyCalendarBoard(): CalendarBoardCell[][] {
  return Array.from({ length: CALENDAR_HOURS }, () =>
    Array.from({ length: CALENDAR_DAYS }, () => null)
  );
}

export function createInitialCalendarBoard(): CalendarBoardCell[][] {
  const board = createEmptyCalendarBoard();
  for (const seed of INITIAL_FIXED_CALENDAR_CELLS) {
    const row = board[seed.row];
    if (row && seed.col >= 0 && seed.col < CALENDAR_DAYS) {
      row[seed.col] = {
        id: seed.id,
        title: seed.title,
        organizer: seed.organizer,
        color: seed.color,
        fixed: true,
        groupId: seed.id,
      };
    }
  }
  return board;
}

function cloneCalendarBoard(board: readonly (readonly CalendarBoardCell[])[]): CalendarBoardCell[][] {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function createScheduledSurprises(rng: Rng): ScheduledSurprise[] {
  const pool = [...SURPRISE_KINDS];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i]!;
    pool[i] = pool[j]!;
    pool[j] = tmp;
  }
  return SURPRISE_MILESTONE_MINS.map((baseMin, idx) => {
    const jitter = Math.round((rng() - 0.5) * 18);
    return {
      id: `surprise-${idx + 1}`,
      kind: pool[idx]!,
      triggerAtMin: Math.max(55, Math.min(450, baseMin + jitter)),
      triggered: false,
    };
  });
}

function clampKpi(value: number): number {
  if (value <= 0) {
    return 0;
  }
  if (value >= 100) {
    return 100;
  }
  return Math.round(value * 100) / 100;
}

export function normalizeComparableValue(raw: string | number): string {
  const trimmed = String(raw).trim();
  if (trimmed.startsWith('=')) {
    return `formula:${trimmed.replace(/\s+/g, '').toUpperCase()}`;
  }
  const numericCandidate = trimmed.replace(/[$€£,\s%]/g, '');
  if (numericCandidate.length > 0 && /^-?\d+(\.\d+)?$/.test(numericCandidate)) {
    const parsed = Number(numericCandidate);
    if (Number.isFinite(parsed)) {
      return `num:${parsed}`;
    }
  }
  return `str:${trimmed.toLowerCase().replace(/\s+/g, ' ')}`;
}

export function getKpiTier(kpiScore: number): KpiTierConfig {
  const clamped = clampKpi(kpiScore);
  for (const tier of KPI_TIERS) {
    if (clamped >= tier.minScore) {
      return tier;
    }
  }
  return KPI_TIERS[KPI_TIERS.length - 1]!;
}

export function getWorkdayPeriod(shiftMinutes: number): WorkdayPeriodConfig {
  const clamped = Math.max(0, Math.min(SHIFT_DURATION_MINUTES, shiftMinutes));
  for (const period of WORKDAY_SCHEDULE) {
    if (clamped < period.endMin) {
      return period;
    }
  }
  return WORKDAY_SCHEDULE[WORKDAY_SCHEDULE.length - 1]!;
}

export function formatShiftTime(shiftMinutes: number): string {
  const clamped = Math.max(0, Math.min(SHIFT_DURATION_MINUTES, Math.floor(shiftMinutes)));
  const totalMinutesFromMidnight = SHIFT_START_HOUR * 60 + clamped;
  const hours24 = Math.floor(totalMinutesFromMidnight / 60);
  const minutes = totalMinutesFromMidnight % 60;
  const suffix = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const paddedMinutes = String(minutes).padStart(2, '0');
  return `${hours12}:${paddedMinutes} ${suffix}`;
}

export function getUnreadCounts(state: SimulationState): Record<TaskAppId, number> {
  const counts: Record<TaskAppId, number> = {
    mail: 0,
    sheets: 0,
    calendar: 0,
    chat: 0,
    slides: 0,
  };
  for (const task of state.tasks) {
    if (task.status === 'pending') {
      counts[task.app] += 1;
    }
  }
  return counts;
}

export function getPendingTaskCount(state: SimulationState): number {
  let count = 0;
  for (const task of state.tasks) {
    if (task.status === 'pending') {
      count += 1;
    }
  }
  return count;
}

export function computeAverageWpm(stats: ShiftStats): number {
  if (stats.currentWpmSamples.length === 0) {
    return 0;
  }
  let sum = 0;
  for (const sample of stats.currentWpmSamples) {
    sum += sample;
  }
  return Math.round(sum / stats.currentWpmSamples.length);
}

export function computeAccuracyPct(stats: ShiftStats): number {
  if (stats.totalCharsTyped <= 0) {
    return 100;
  }
  const clean = Math.max(0, stats.totalCharsTyped - stats.totalTypos);
  return Math.round((clean / stats.totalCharsTyped) * 100);
}

export function computeShiftGrade(state: SimulationState): ShiftGrade {
  if (state.phase === 'fired') {
    return 'D';
  }
  if (state.kpiScore >= 90 && state.stats.tasksMissed === 0) {
    return 'S';
  }
  if (state.kpiScore >= 80 && state.stats.tasksMissed <= 2) {
    return 'A';
  }
  if (state.kpiScore >= 65) {
    return 'B';
  }
  if (state.kpiScore >= 45) {
    return 'C';
  }
  return 'D';
}

export function getActiveScoreMultiplier(buffs: readonly ActiveBuff[]): number {
  let multiplier = 1;
  for (const buff of buffs) {
    if (buff.remainingSec <= 0) {
      continue;
    }
    if (buff.kind === 'coffee_boost' || buff.kind === 'all_hands_breather') {
      if (buff.scoreMultiplier > multiplier) {
        multiplier = buff.scoreMultiplier;
      }
    }
  }
  return multiplier;
}

export function isSpawnPausedByBuffs(buffs: readonly ActiveBuff[]): boolean {
  for (const buff of buffs) {
    if (buff.remainingSec <= 0) {
      continue;
    }
    if (buff.kind === 'all_hands_breather') {
      return true;
    }
    if (buff.kind === 'coffee_boost') {
      const pauseLeft =
        buff.spawnPauseRemainingSec ??
        Math.max(0, buff.remainingSec - (COFFEE_BOOST_DURATION_SEC - COFFEE_BOOST_SPAWN_PAUSE_SEC));
      if (pauseLeft > 0) {
        return true;
      }
    }
  }
  return false;
}

export function validateCalendarPiecePlacement(
  board: readonly (readonly CalendarBoardCell[])[],
  task: Pick<CalendarTask, 'shapeId' | 'rotation' | 'allowedDays' | 'allowedHours'>,
  anchorCol: number,
  anchorRow: number,
  rotation?: CalendarRotation
): CalendarPieceValidation {
  const effectiveRotation = rotation ?? task.rotation;
  const offsets = rotateShapeCells(POLYOMINO_SHAPES[task.shapeId], effectiveRotation);
  const cells = offsets.map((offset) => ({
    col: anchorCol + offset.col,
    row: anchorRow + offset.row,
  }));

  if (!Number.isInteger(anchorCol) || !Number.isInteger(anchorRow)) {
    return {
      valid: false,
      reason: 'Invalid calendar grid coordinates.',
      cells,
      clearedRows: [],
      clearedCols: [],
    };
  }

  for (const cell of cells) {
    if (
      cell.col < 0 ||
      cell.col >= CALENDAR_DAYS ||
      cell.row < 0 ||
      cell.row >= CALENDAR_HOURS
    ) {
      return {
        valid: false,
        reason: 'Meeting block extends outside Mon–Fri 9 AM–5 PM grid.',
        cells,
        clearedRows: [],
        clearedCols: [],
      };
    }
    if (task.allowedDays && !task.allowedDays.includes(cell.col)) {
      return {
        valid: false,
        reason: 'Block violates organizer day restriction.',
        cells,
        clearedRows: [],
        clearedCols: [],
      };
    }
    if (task.allowedHours && !task.allowedHours.includes(cell.row)) {
      return {
        valid: false,
        reason: 'Block violates organizer hour window.',
        cells,
        clearedRows: [],
        clearedCols: [],
      };
    }
    const existing = board[cell.row]?.[cell.col];
    if (existing !== null && existing !== undefined) {
      return {
        valid: false,
        reason: `Conflicts with "${existing.title}".`,
        cells,
        clearedRows: [],
        clearedCols: [],
      };
    }
  }

  const placedKeys = new Set(cells.map((c) => `${c.row}:${c.col}`));
  const clearedRows: number[] = [];
  const clearedCols: number[] = [];

  for (let row = 0; row < CALENDAR_HOURS; row += 1) {
    let fullRow = true;
    for (let col = 0; col < CALENDAR_DAYS; col += 1) {
      const occupied =
        (board[row]?.[col] !== null && board[row]?.[col] !== undefined) ||
        placedKeys.has(`${row}:${col}`);
      if (!occupied) {
        fullRow = false;
        break;
      }
    }
    if (fullRow) {
      clearedRows.push(row);
    }
  }

  for (let col = 0; col < CALENDAR_DAYS; col += 1) {
    let fullCol = true;
    for (let row = 0; row < CALENDAR_HOURS; row += 1) {
      const occupied =
        (board[row]?.[col] !== null && board[row]?.[col] !== undefined) ||
        placedKeys.has(`${row}:${col}`);
      if (!occupied) {
        fullCol = false;
        break;
      }
    }
    if (fullCol) {
      clearedCols.push(col);
    }
  }

  return {
    valid: true,
    cells,
    clearedRows,
    clearedCols,
  };
}

function hasAnyValidPlacement(
  board: readonly (readonly CalendarBoardCell[])[],
  task: Pick<CalendarTask, 'shapeId' | 'rotation' | 'allowedDays' | 'allowedHours'>
): boolean {
  for (const rot of [0, 1, 2, 3] as const) {
    for (let row = 0; row < CALENDAR_HOURS; row += 1) {
      for (let col = 0; col < CALENDAR_DAYS; col += 1) {
        if (validateCalendarPiecePlacement(board, task, col, row, rot).valid) {
          return true;
        }
      }
    }
  }
  return false;
}

function countOccupiedCells(board: readonly (readonly CalendarBoardCell[])[]): number {
  let count = 0;
  for (let row = 0; row < CALENDAR_HOURS; row += 1) {
    for (let col = 0; col < CALENDAR_DAYS; col += 1) {
      if (board[row]?.[col]) {
        count += 1;
      }
    }
  }
  return count;
}

function autoArchiveFullestDayColumn(
  board: readonly (readonly CalendarBoardCell[])[]
): { board: CalendarBoardCell[][]; archivedCol: number | undefined } {
  let bestCol = -1;
  let bestCount = 0;
  for (let col = 0; col < CALENDAR_DAYS; col += 1) {
    let colCount = 0;
    for (let row = 0; row < CALENDAR_HOURS; row += 1) {
      if (board[row]?.[col]) {
        colCount += 1;
      }
    }
    if (colCount > bestCount) {
      bestCount = colCount;
      bestCol = col;
    }
  }
  if (bestCol === -1) {
    return { board: cloneCalendarBoard(board), archivedCol: undefined };
  }
  const nextBoard = cloneCalendarBoard(board);
  for (let row = 0; row < CALENDAR_HOURS; row += 1) {
    const r = nextBoard[row];
    if (r) {
      r[bestCol] = null;
    }
  }
  return { board: nextBoard, archivedCol: bestCol };
}

function pickFromPool<T extends { templateId: string }>(
  pool: readonly T[],
  usedIds: readonly string[],
  rng: Rng
): T {
  const unused = pool.filter((item) => !usedIds.includes(item.templateId));
  const candidates = unused.length > 0 ? unused : pool;
  const index = Math.min(candidates.length - 1, Math.floor(rng() * candidates.length));
  return candidates[index]!;
}

function nextId(state: SimulationState, prefix: string): { id: string; nextSequenceId: number } {
  return {
    id: `${prefix}-${state.nextSequenceId}`,
    nextSequenceId: state.nextSequenceId + 1,
  };
}

function describeTaskForToast(task: OfficeTask): {
  title: string;
  body: string;
  urgency: 'normal' | 'high';
} {
  switch (task.app) {
    case 'mail':
      return {
        title: `Mail 365: ${task.from}`,
        body: task.subject,
        urgency: task.importance,
      };
    case 'sheets':
      return {
        title: `Sheets 365: ${task.fileName}`,
        body: task.title,
        urgency: 'normal',
      };
    case 'calendar':
      return {
        title: `Calendar: ${task.organizer}`,
        body: `${task.title} (${task.constraintLabel})`,
        urgency: 'normal',
      };
    case 'chat':
      return {
        title: `WorkChat: ${task.sender}`,
        body: task.message.length > 80 ? `${task.message.slice(0, 77)}...` : task.message,
        urgency: task.kind === 'cross_app' ? 'high' : 'normal',
      };
    case 'slides':
      return {
        title: `Slides 365: ${task.deckName}`,
        body: `Slide ${task.slideNumber} — ${task.slideTitle}`,
        urgency: 'normal',
      };
  }
}

function taskMissedTitle(task: OfficeTask): string {
  switch (task.app) {
    case 'mail':
      return task.subject;
    case 'sheets':
      return task.fileName;
    case 'calendar':
      return task.title;
    case 'chat':
      return `Message from ${task.sender}`;
    case 'slides':
      return `${task.deckName} (Slide ${task.slideNumber})`;
  }
}

function spawnMailTask(state: SimulationState, rng: Rng): { state: SimulationState; task: MailTask } {
  const config = DIFFICULTY_CONFIG[state.difficulty];
  const pendingPhishing = state.tasks.filter(
    (t): t is MailTask => t.app === 'mail' && t.status === 'pending' && t.mailKind === 'phishing'
  ).length;
  const phishingPool = MAIL_TEMPLATES.filter((m) => m.mailKind === 'phishing');
  const legitPool = MAIL_TEMPLATES.filter((m) => m.mailKind !== 'phishing');
  const phishingChance = Math.min(
    0.85,
    0.22 + SHIFT_MODIFIER_CONFIG[state.modifier].phishingChanceBonus
  );
  const spawnPhishing =
    state.onboardingStep === 'done' &&
    pendingPhishing < 2 &&
    phishingPool.length > 0 &&
    rng() < phishingChance;

  const tpl = pickFromPool(spawnPhishing ? phishingPool : legitPool, state.usedContentIds, rng);
  const { id, nextSequenceId } = nextId(state, 'mail');
  const sla = Math.round(tpl.slaMinutes * config.slaMultiplier);
  const task: MailTask = {
    id,
    app: 'mail',
    mailKind: tpl.mailKind,
    from: tpl.from,
    fromRole: tpl.fromRole,
    senderDomain: tpl.senderDomain,
    subject: tpl.subject,
    incomingBody: tpl.incomingBody,
    replyTemplate: tpl.replyTemplate,
    phishingClues: tpl.phishingClues ? [...tpl.phishingClues] : undefined,
    importance: tpl.importance,
    createdAtMin: state.shiftMinutes,
    dueAtMin: Math.min(SHIFT_DURATION_MINUTES + 15, state.shiftMinutes + sla),
    status: 'pending',
  };
  return {
    task,
    state: {
      ...state,
      nextSequenceId,
      tasks: [...state.tasks, task],
      usedContentIds: [...state.usedContentIds, tpl.templateId],
    },
  };
}

function spawnSheetTask(
  state: SimulationState,
  rng: Rng
): { state: SimulationState; task: SheetTask } {
  const config = DIFFICULTY_CONFIG[state.difficulty];
  const tpl = pickFromPool(SHEET_TEMPLATES, state.usedContentIds, rng);
  const { id, nextSequenceId } = nextId(state, 'sheet');
  const sla = Math.round(tpl.slaMinutes * config.slaMultiplier);
  const task: SheetTask = {
    id,
    app: 'sheets',
    fileName: tpl.fileName,
    sheetTab: tpl.sheetTab,
    title: tpl.title,
    columns: tpl.columns.map((c) => ({ ...c })),
    rows: tpl.rows.map((r) => ({ ...r })),
    defects: tpl.defects.map((d) => ({
      ...d,
      formulaChoices: d.formulaChoices ? [...d.formulaChoices] : undefined,
      fixed: false,
    })),
    referenceKey: { ...tpl.referenceKey },
    createdAtMin: state.shiftMinutes,
    dueAtMin: Math.min(SHIFT_DURATION_MINUTES + 15, state.shiftMinutes + sla),
    status: 'pending',
  };
  return {
    task,
    state: {
      ...state,
      nextSequenceId,
      tasks: [...state.tasks, task],
      usedContentIds: [...state.usedContentIds, tpl.templateId],
    },
  };
}

function spawnCalendarTask(
  state: SimulationState,
  rng: Rng
): { state: SimulationState; task: CalendarTask } | null {
  const config = DIFFICULTY_CONFIG[state.difficulty];
  const pendingTitles = new Set(
    state.tasks
      .filter((t): t is CalendarTask => t.app === 'calendar' && t.status === 'pending')
      .map((t) => t.title)
  );

  let workingBoard = state.calendarBoard;
  const findFeasible = (board: readonly (readonly CalendarBoardCell[])[]) =>
    CALENDAR_TEMPLATES.filter(
      (tpl) =>
        !pendingTitles.has(tpl.title) &&
        hasAnyValidPlacement(board, {
          shapeId: tpl.shapeId,
          rotation: 0,
          allowedDays: tpl.allowedDays,
          allowedHours: tpl.allowedHours,
        })
    );

  let feasible = findFeasible(workingBoard);
  if (feasible.length === 0) {
    const archived = autoArchiveFullestDayColumn(workingBoard);
    workingBoard = archived.board;
    feasible = findFeasible(workingBoard);
  }
  if (feasible.length === 0) {
    return null;
  }

  const tpl = pickFromPool(feasible, state.usedContentIds, rng);
  const { id, nextSequenceId } = nextId(state, 'cal');
  const sla = Math.round(tpl.slaMinutes * config.slaMultiplier);
  const task: CalendarTask = {
    id,
    app: 'calendar',
    organizer: tpl.organizer,
    title: tpl.title,
    shapeId: tpl.shapeId,
    color: tpl.color,
    rotation: 0,
    constraintLabel: tpl.constraintLabel,
    allowedDays: tpl.allowedDays ? [...tpl.allowedDays] : undefined,
    allowedHours: tpl.allowedHours ? [...tpl.allowedHours] : undefined,
    createdAtMin: state.shiftMinutes,
    dueAtMin: Math.min(SHIFT_DURATION_MINUTES + 15, state.shiftMinutes + sla),
    status: 'pending',
  };
  return {
    task,
    state: {
      ...state,
      calendarBoard: workingBoard,
      nextSequenceId,
      tasks: [...state.tasks, task],
      usedContentIds: [...state.usedContentIds, tpl.templateId],
    },
  };
}

function findReferenceableSheet(state: SimulationState): SheetTask | null {
  const queriedSheets = new Set(
    state.tasks
      .filter((t): t is ChatTask => t.app === 'chat' && Boolean(t.sourceSheetName))
      .map((t) => t.sourceSheetName!)
  );
  for (let i = state.tasks.length - 1; i >= 0; i -= 1) {
    const t = state.tasks[i];
    if (t && t.app === 'sheets' && t.referenceKey && !queriedSheets.has(t.fileName)) {
      return t;
    }
  }
  return null;
}

function spawnChatTask(
  state: SimulationState,
  rng: Rng,
  allowTriage: boolean
): { state: SimulationState; task: ChatTask } | null {
  const config = DIFFICULTY_CONFIG[state.difficulty];
  const refSheet = findReferenceableSheet(state);
  const shouldCrossApp = refSheet !== null && (!allowTriage || rng() < 0.45);

  if (shouldCrossApp && refSheet && refSheet.referenceKey) {
    const promptTpl = pickFromPool(CROSS_APP_CHAT_TEMPLATES, [], rng);
    const { id, nextSequenceId } = nextId(state, 'chat');
    const sla = Math.round(promptTpl.slaMinutes * config.slaMultiplier);
    const task: ChatTask = {
      id,
      app: 'chat',
      sender: promptTpl.sender,
      senderRole: promptTpl.senderRole,
      kind: 'cross_app',
      message: promptTpl.buildMessage(refSheet.fileName, refSheet.referenceKey.label),
      expectedValue: refSheet.referenceKey.value,
      sourceSheetName: refSheet.fileName,
      sourceMetricLabel: refSheet.referenceKey.label,
      createdAtMin: state.shiftMinutes,
      dueAtMin: Math.min(SHIFT_DURATION_MINUTES + 15, state.shiftMinutes + sla),
      status: 'pending',
    };
    return {
      task,
      state: {
        ...state,
        nextSequenceId,
        tasks: [...state.tasks, task],
      },
    };
  }

  if (!allowTriage) {
    return null;
  }

  const tpl = pickFromPool(CHAT_TRIAGE_TEMPLATES, state.usedContentIds, rng);
  const { id, nextSequenceId } = nextId(state, 'chat');
  const sla = Math.round(tpl.slaMinutes * config.slaMultiplier);
  const task: ChatTask = {
    id,
    app: 'chat',
    sender: tpl.sender,
    senderRole: tpl.senderRole,
    kind: 'triage',
    message: tpl.message,
    replies: tpl.replies.map((r) => ({ ...r })),
    createdAtMin: state.shiftMinutes,
    dueAtMin: Math.min(SHIFT_DURATION_MINUTES + 15, state.shiftMinutes + sla),
    status: 'pending',
  };
  return {
    task,
    state: {
      ...state,
      nextSequenceId,
      tasks: [...state.tasks, task],
      usedContentIds: [...state.usedContentIds, tpl.templateId],
    },
  };
}

const TASK_APP_POOL: readonly TaskAppId[] = ['mail', 'sheets', 'calendar', 'chat', 'slides'];

function spawnSlideTask(
  state: SimulationState,
  rng: Rng
): { state: SimulationState; task: SlideTask } {
  const config = DIFFICULTY_CONFIG[state.difficulty];
  const tpl = pickFromPool(SLIDE_TEMPLATES, state.usedContentIds, rng);
  const { id, nextSequenceId } = nextId(state, 'slide');
  const sla = Math.round(tpl.slaMinutes * config.slaMultiplier);
  const task: SlideTask = {
    id,
    app: 'slides',
    deckName: tpl.deckName,
    slideNumber: tpl.slideNumber,
    slideTitle: tpl.slideTitle,
    presenter: tpl.presenter,
    issueKind: tpl.issueKind,
    instruction: tpl.instruction,
    elements: tpl.elements.map((el) => ({
      ...el,
      typoSuggestions: el.typoSuggestions ? [...el.typoSuggestions] : undefined,
      chartOptions: el.chartOptions ? el.chartOptions.map((opt) => ({ ...opt })) : undefined,
    })),
    createdAtMin: state.shiftMinutes,
    dueAtMin: Math.min(SHIFT_DURATION_MINUTES + 15, state.shiftMinutes + sla),
    status: 'pending',
  };
  return {
    task,
    state: {
      ...state,
      nextSequenceId,
      tasks: [...state.tasks, task],
      usedContentIds: [...state.usedContentIds, tpl.templateId],
    },
  };
}

function sampleTaskApp(modifier: ShiftModifierId, excludeChat: boolean, rng: Rng): TaskAppId {
  const weights = SHIFT_MODIFIER_CONFIG[modifier].spawnWeights;
  const eligible = excludeChat ? TASK_APP_POOL.filter((app) => app !== 'chat') : TASK_APP_POOL;
  let totalWeight = 0;
  for (const app of eligible) {
    totalWeight += weights[app];
  }
  let cursor = rng() * totalWeight;
  for (const app of eligible) {
    cursor -= weights[app];
    if (cursor < 0) {
      return app;
    }
  }
  return eligible[eligible.length - 1]!;
}

function spawnNextRandomTask(
  state: SimulationState,
  rng: Rng
): { state: SimulationState; task: OfficeTask } {
  const dndActive = state.tools.dnd.activeRemainingSec > 0;
  const chosen = sampleTaskApp(state.modifier, dndActive, rng);

  if (chosen === 'slides') {
    return spawnSlideTask(state, rng);
  }
  if (chosen === 'calendar') {
    const calResult = spawnCalendarTask(state, rng);
    if (calResult) {
      return calResult;
    }
    return spawnMailTask(state, rng);
  }
  if (chosen === 'chat') {
    const chatResult = spawnChatTask(state, rng, !dndActive);
    if (chatResult) {
      return chatResult;
    }
    return spawnMailTask(state, rng);
  }
  if (chosen === 'sheets') {
    return spawnSheetTask(state, rng);
  }
  return spawnMailTask(state, rng);
}

export function createLockScreenSimulation(
  difficulty: DifficultyId = 'intern',
  modifier: ShiftModifierId = 'standard'
): SimulationState {
  return {
    phase: 'lockscreen',
    difficulty,
    modifier,
    shiftMinutes: 0,
    elapsedRealSec: 0,
    kpiScore: INITIAL_KPI_SCORE,
    tasks: [],
    calendarBoard: createInitialCalendarBoard(),
    heldCalendarTaskId: null,
    tools: createInitialTools(difficulty),
    hazard: { kind: 'none' },
    activeBuffs: [],
    surprisePrompt: { kind: 'none' },
    scheduledSurprises: [],
    onboardingStep: DIFFICULTY_CONFIG[difficulty].hasOnboarding ? 'mail_intro' : 'done',
    stats: createEmptyStats(),
    spawnCooldownSec: DIFFICULTY_CONFIG[difficulty].baseSpawnIntervalSec,
    nextHazardCheckSec: 55,
    nextSequenceId: 1,
    usedContentIds: [],
  };
}

export function createInitialSimulation(
  difficulty: DifficultyId,
  rng: Rng = Math.random,
  modifier: ShiftModifierId = 'standard'
): SimulationState {
  const config = DIFFICULTY_CONFIG[difficulty];
  const base: SimulationState = {
    phase: 'active',
    difficulty,
    modifier,
    shiftMinutes: 0,
    elapsedRealSec: 0,
    kpiScore: INITIAL_KPI_SCORE,
    tasks: [],
    calendarBoard: createInitialCalendarBoard(),
    heldCalendarTaskId: null,
    tools: createInitialTools(difficulty),
    hazard: { kind: 'none' },
    activeBuffs: [],
    surprisePrompt: { kind: 'none' },
    scheduledSurprises: createScheduledSurprises(rng),
    onboardingStep: config.hasOnboarding ? 'mail_intro' : 'done',
    stats: createEmptyStats(),
    spawnCooldownSec: Math.round(config.baseSpawnIntervalSec * 0.7),
    nextHazardCheckSec: 55,
    nextSequenceId: 1,
    usedContentIds: [],
  };

  if (config.hasOnboarding) {
    const { id, nextSequenceId } = nextId(base, 'onboard-mail');
    return {
      ...base,
      nextSequenceId,
      tasks: [createOnboardingMailTask(id, 0)],
      spawnCooldownSec: 12,
    };
  }

  const withMail = spawnMailTask(base, rng).state;
  if (modifier === 'pitch_crunch') {
    return spawnSlideTask(withMail, rng).state;
  }
  if (modifier === 'calendar_blitz') {
    const withCal = spawnCalendarTask(withMail, rng);
    return withCal ? withCal.state : withMail;
  }
  return spawnSheetTask(withMail, rng).state;
}

function advanceOnboardingStep(
  state: SimulationState,
  events: SimulationEvent[]
): SimulationState {
  if (state.onboardingStep === 'done') {
    return state;
  }

  const transitionMap: Record<Exclude<OnboardingStepId, 'done'>, OnboardingStepId> = {
    mail_intro: 'sheets_intro',
    sheets_intro: 'calendar_intro',
    calendar_intro: 'chat_intro',
    chat_intro: 'slides_intro',
    slides_intro: 'done',
  };

  const nextStep = transitionMap[state.onboardingStep];
  events.push({ kind: 'onboarding_advanced', step: nextStep });

  if (nextStep === 'sheets_intro') {
    const { id, nextSequenceId } = nextId(state, 'onboard-sheet');
    const task = createOnboardingSheetTask(id, state.shiftMinutes);
    const toast = describeTaskForToast(task);
    events.push({
      kind: 'task_spawned',
      taskId: task.id,
      app: task.app,
      title: toast.title,
      body: toast.body,
      urgency: toast.urgency,
    });
    return {
      ...state,
      onboardingStep: nextStep,
      nextSequenceId,
      tasks: [...state.tasks, task],
    };
  }

  if (nextStep === 'calendar_intro') {
    const { id, nextSequenceId } = nextId(state, 'onboard-cal');
    const task = createOnboardingCalendarTask(id, state.shiftMinutes);
    const toast = describeTaskForToast(task);
    events.push({
      kind: 'task_spawned',
      taskId: task.id,
      app: task.app,
      title: toast.title,
      body: toast.body,
      urgency: toast.urgency,
    });
    return {
      ...state,
      onboardingStep: nextStep,
      nextSequenceId,
      tasks: [...state.tasks, task],
    };
  }

  if (nextStep === 'chat_intro') {
    const { id, nextSequenceId } = nextId(state, 'onboard-chat');
    const task = createOnboardingChatTask(id, state.shiftMinutes);
    const toast = describeTaskForToast(task);
    events.push({
      kind: 'task_spawned',
      taskId: task.id,
      app: task.app,
      title: toast.title,
      body: toast.body,
      urgency: toast.urgency,
    });
    return {
      ...state,
      onboardingStep: nextStep,
      nextSequenceId,
      tasks: [...state.tasks, task],
    };
  }

  if (nextStep === 'slides_intro') {
    const { id, nextSequenceId } = nextId(state, 'onboard-slide');
    const task = createOnboardingSlideTask(id, state.shiftMinutes);
    events.push({
      kind: 'task_spawned',
      taskId: task.id,
      app: task.app,
      title: 'Slides 365: Henry Wong',
      body: `${task.deckName} — Align the offset KPI card to Smart Guides`,
      urgency: 'normal',
    });
    return {
      ...state,
      onboardingStep: nextStep,
      nextSequenceId,
      tasks: [...state.tasks, task],
    };
  }

  return {
    ...state,
    onboardingStep: 'done',
    spawnCooldownSec: 5,
  };
}

function grantBonusToolCharge(tools: Record<ToolId, ToolState>): {
  tools: Record<ToolId, ToolState>;
  grantedToolId: ToolId;
} {
  const nextTools: Record<ToolId, ToolState> = {
    dnd: { ...tools.dnd },
    quick_template: { ...tools.quick_template },
  };
  const preferQuick =
    nextTools.quick_template.charges <= nextTools.dnd.charges &&
    nextTools.quick_template.charges < nextTools.quick_template.maxCharges;
  const chosen: ToolId = preferQuick
    ? 'quick_template'
    : nextTools.dnd.charges < nextTools.dnd.maxCharges
      ? 'dnd'
      : 'quick_template';
  nextTools[chosen].charges = Math.min(
    nextTools[chosen].maxCharges,
    nextTools[chosen].charges + 1
  );
  return { tools: nextTools, grantedToolId: chosen };
}

function applyTaskSuccess(
  state: SimulationState,
  app: TaskAppId,
  taskId: string,
  basePoints: number,
  kpiGain: number,
  events: SimulationEvent[]
): SimulationState {
  const newStreak = state.stats.currentStreak + 1;
  const streakBonus = Math.min(140, Math.max(0, newStreak - 1) * 15);
  const buffMultiplier = getActiveScoreMultiplier(state.activeBuffs);
  const modifierMultiplier = SHIFT_MODIFIER_CONFIG[state.modifier].scoreMultiplier;
  const totalPoints = Math.round((basePoints + streakBonus) * buffMultiplier * modifierMultiplier);
  let nextKpi = clampKpi(state.kpiScore + kpiGain);
  let extraScore = 0;
  let extraSurprisesCompleted = 0;

  let nextTools: Record<ToolId, ToolState> = {
    dnd: { ...state.tools.dnd },
    quick_template: { ...state.tools.quick_template },
  };

  for (const toolId of ['dnd', 'quick_template'] as const) {
    const tool = nextTools[toolId];
    if (tool.charges < tool.maxCharges) {
      tool.streakProgress += 1;
      if (tool.streakProgress >= tool.streakNeeded) {
        tool.charges += 1;
        tool.streakProgress = 0;
        events.push({ kind: 'tool_earned', toolId });
      }
    }
  }

  events.push({
    kind: 'task_completed',
    taskId,
    app,
    pointsDelta: totalPoints,
    kpiDelta: Math.round((nextKpi - state.kpiScore) * 100) / 100,
  });

  const nextBuffs: ActiveBuff[] = [];
  for (const buff of state.activeBuffs) {
    if (buff.kind === 'spot_check_bounty' && buff.remainingSec > 0) {
      const nextCompleted = buff.completedCount + 1;
      if (nextCompleted >= buff.targetCount) {
        extraScore += buff.rewardScore;
        nextKpi = clampKpi(nextKpi + buff.rewardKpi);
        extraSurprisesCompleted += 1;
        const granted = grantBonusToolCharge(nextTools);
        nextTools = granted.tools;
        events.push({
          kind: 'bounty_completed',
          rewardScore: buff.rewardScore,
          rewardKpi: buff.rewardKpi,
          grantedToolId: granted.grantedToolId,
        });
      } else {
        nextBuffs.push({ ...buff, completedCount: nextCompleted });
      }
    } else {
      nextBuffs.push(buff);
    }
  }

  return {
    ...state,
    kpiScore: nextKpi,
    tools: nextTools,
    activeBuffs: nextBuffs,
    stats: {
      ...state.stats,
      tasksCompleted: state.stats.tasksCompleted + 1,
      surprisesCompleted: state.stats.surprisesCompleted + extraSurprisesCompleted,
      currentStreak: newStreak,
      bestStreak: Math.max(state.stats.bestStreak, newStreak),
      score: state.stats.score + totalPoints + extraScore,
    },
  };
}

function finalizeIfTerminated(
  state: SimulationState,
  reason: string,
  events: SimulationEvent[]
): SimulationState {
  if (state.kpiScore > 0) {
    return state;
  }
  events.push({ kind: 'shift_ended', outcome: 'fired', reason });
  return {
    ...state,
    kpiScore: 0,
    phase: 'fired',
    terminationReason: reason,
  };
}

function triggerScheduledSurprise(
  state: SimulationState,
  surprise: ScheduledSurprise,
  events: SimulationEvent[]
): SimulationState {
  const updatedSchedule = state.scheduledSurprises.map((s) =>
    s.id === surprise.id ? { ...s, triggered: true } : s
  );

  switch (surprise.kind) {
    case 'coffee_run': {
      const title = 'Mid-Shift Coffee Run';
      const body =
        'Your pod is heading to the espresso bar. Step out for a quick reset (+10 KPI & Coffee Boost) or keep grinding (+250 pts & +1 Quick Template)?';
      events.push({ kind: 'surprise_triggered', surpriseKind: 'coffee_run', title, body });
      return {
        ...state,
        scheduledSurprises: updatedSchedule,
        surprisePrompt: { kind: 'coffee_run', title, body, secondsLeft: 24 },
      };
    }
    case 'intern_relief': {
      const title = 'Maya Offers Spare Bandwidth';
      const body =
        'Coworker Maya wrapped her queue early and can clear your oldest pending Mail or Sheet right now.';
      events.push({ kind: 'surprise_triggered', surpriseKind: 'intern_relief', title, body });
      return {
        ...state,
        scheduledSurprises: updatedSchedule,
        surprisePrompt: { kind: 'intern_relief', title, body, secondsLeft: 24 },
      };
    }
    case 'vpn_reconnect': {
      const title = 'VPN Gateway Re-Auth Needed';
      const body =
        'Corporate VPN dropped. Click Reconnect VPN within 18 seconds for a quick IT bonus or lose -6 KPI.';
      events.push({ kind: 'surprise_triggered', surpriseKind: 'vpn_reconnect', title, body });
      return {
        ...state,
        scheduledSurprises: updatedSchedule,
        surprisePrompt: { kind: 'vpn_reconnect', title, body, secondsLeft: 18 },
      };
    }
    case 'all_hands_breather': {
      const title = 'All-Hands Town Hall Breather';
      const body =
        'Everyone is in the company Town Hall! New task spawns are paused for 25s and cleared tasks earn 2.0x points.';
      events.push({
        kind: 'surprise_triggered',
        surpriseKind: 'all_hands_breather',
        title,
        body,
      });
      const filteredBuffs = state.activeBuffs.filter((b) => b.kind !== 'all_hands_breather');
      return {
        ...state,
        scheduledSurprises: updatedSchedule,
        activeBuffs: [
          ...filteredBuffs,
          {
            kind: 'all_hands_breather',
            remainingSec: ALL_HANDS_BREATHER_DURATION_SEC,
            scoreMultiplier: 2.0,
          },
        ],
      };
    }
    case 'spot_check_bounty': {
      const title = 'Executive Spot-Check Bounty';
      const body =
        'Optional 45s sprint: complete any 2 tasks for +400 pts, +10 KPI, and +1 Tool Charge (zero penalty if missed).';
      events.push({
        kind: 'surprise_triggered',
        surpriseKind: 'spot_check_bounty',
        title,
        body,
      });
      const filteredBuffs = state.activeBuffs.filter((b) => b.kind !== 'spot_check_bounty');
      return {
        ...state,
        scheduledSurprises: updatedSchedule,
        activeBuffs: [
          ...filteredBuffs,
          {
            kind: 'spot_check_bounty',
            remainingSec: SPOT_CHECK_BOUNTY_DURATION_SEC,
            targetCount: 2,
            completedCount: 0,
            rewardScore: 400,
            rewardKpi: 10,
          },
        ],
      };
    }
  }
}

export function tickSimulation(
  state: SimulationState,
  dtSec: number,
  rng: Rng = Math.random
): SimulationStepResult {
  if (state.phase !== 'active' || dtSec <= 0) {
    return { state, events: [] };
  }

  const dt = Math.min(dtSec, 5);
  const config = DIFFICULTY_CONFIG[state.difficulty];
  const events: SimulationEvent[] = [];

  const nextElapsed = state.elapsedRealSec + dt;
  const deltaShiftMin = (dt / config.shiftRealSeconds) * SHIFT_DURATION_MINUTES;
  const nextShiftMinutes = state.shiftMinutes + deltaShiftMin;

  const nextTools: Record<ToolId, ToolState> = {
    dnd: {
      ...state.tools.dnd,
      activeRemainingSec: Math.max(0, state.tools.dnd.activeRemainingSec - dt),
      cooldownRemainingSec: Math.max(0, state.tools.dnd.cooldownRemainingSec - dt),
    },
    quick_template: {
      ...state.tools.quick_template,
      activeRemainingSec: Math.max(0, state.tools.quick_template.activeRemainingSec - dt),
      cooldownRemainingSec: Math.max(0, state.tools.quick_template.cooldownRemainingSec - dt),
    },
  };

  const nextBuffs: ActiveBuff[] = [];
  for (const buff of state.activeBuffs) {
    const remaining = buff.remainingSec - dt;
    if (remaining <= 0) {
      continue;
    }
    if (buff.kind === 'coffee_boost') {
      const currentPause =
        buff.spawnPauseRemainingSec ??
        Math.max(0, buff.remainingSec - (COFFEE_BOOST_DURATION_SEC - COFFEE_BOOST_SPAWN_PAUSE_SEC));
      nextBuffs.push({
        ...buff,
        remainingSec: remaining,
        spawnPauseRemainingSec: Math.max(0, currentPause - dt),
      });
    } else {
      nextBuffs.push({
        ...buff,
        remainingSec: remaining,
      });
    }
  }

  let nextKpi = state.kpiScore;
  let nextStats = { ...state.stats };
  let nextHazard = state.hazard;
  let nextSurprisePrompt = state.surprisePrompt;
  let terminationHint = 'Shift KPI dropped to zero under backlog pressure.';

  if (nextHazard.kind === 'windows_update') {
    const remaining = nextHazard.secondsLeft - dt;
    if (remaining <= 0) {
      nextKpi = clampKpi(nextKpi - HAZARD_REBOOT_KPI_PENALTY);
      nextStats = {
        ...nextStats,
        currentStreak: 0,
      };
      nextHazard = { kind: 'none' };
      terminationHint = 'Forced Windows Update reboot tanked shift KPI.';
      events.push({
        kind: 'hazard_expired',
        hazard: 'windows_update',
        kpiDelta: -HAZARD_REBOOT_KPI_PENALTY,
      });
    } else {
      nextHazard = { ...nextHazard, secondsLeft: remaining };
    }
  }

  if (nextSurprisePrompt.kind !== 'none') {
    const remaining = nextSurprisePrompt.secondsLeft - dt;
    if (remaining <= 0) {
      if (nextSurprisePrompt.kind === 'vpn_reconnect') {
        nextKpi = clampKpi(nextKpi - 6);
        terminationHint = 'Missed VPN reconnect dropped shift KPI.';
        events.push({
          kind: 'surprise_resolved',
          surpriseKind: 'vpn_reconnect',
          choiceId: 'expired',
          summary: 'VPN reconnect timed out (-6 KPI).',
          pointsDelta: 0,
          kpiDelta: -6,
        });
      }
      nextSurprisePrompt = { kind: 'none' };
    } else {
      nextSurprisePrompt = { ...nextSurprisePrompt, secondsLeft: remaining };
    }
  }

  let nextHeldCalendarTaskId = state.heldCalendarTaskId;
  const updatedTasks = state.tasks.map((task): OfficeTask => {
    if (task.status !== 'pending' || nextShiftMinutes < task.dueAtMin) {
      return task;
    }
    if (state.onboardingStep !== 'done' && task.id.startsWith('onboard-')) {
      return task;
    }
    const isHeavy =
      (task.app === 'mail' && task.importance === 'high') ||
      (task.app === 'chat' && task.kind === 'cross_app');
    const penalty = isHeavy ? 9 : 7;
    nextKpi = clampKpi(nextKpi - penalty);
    nextStats = {
      ...nextStats,
      tasksMissed: nextStats.tasksMissed + 1,
      currentStreak: 0,
    };
    terminationHint = `Missed SLA on ${taskMissedTitle(task)}.`;
    if (task.id === nextHeldCalendarTaskId) {
      nextHeldCalendarTaskId = null;
    }
    events.push({
      kind: 'task_missed',
      taskId: task.id,
      app: task.app,
      title: taskMissedTitle(task),
      kpiDelta: -penalty,
    });
    return { ...task, status: 'missed' };
  });

  let nextState: SimulationState = {
    ...state,
    shiftMinutes: nextShiftMinutes,
    elapsedRealSec: nextElapsed,
    kpiScore: nextKpi,
    tasks: updatedTasks,
    heldCalendarTaskId: nextHeldCalendarTaskId,
    tools: nextTools,
    hazard: nextHazard,
    activeBuffs: nextBuffs,
    surprisePrompt: nextSurprisePrompt,
    stats: nextStats,
  };

  if (nextState.onboardingStep === 'done') {
    const pendingCount = getPendingTaskCount(nextState);
    if (pendingCount > config.backlogThreshold) {
      const overflow = pendingCount - config.backlogThreshold;
      const drain = overflow * config.kpiDrainPerOverflowTaskPerSec * dt;
      nextState = {
        ...nextState,
        kpiScore: clampKpi(nextState.kpiScore - drain),
      };
      if (nextState.kpiScore <= 0) {
        terminationHint = 'Sustained backlog overflow exhausted shift KPI.';
      }
    }
  }

  if (nextState.kpiScore <= 0) {
    nextState = finalizeIfTerminated(nextState, terminationHint, events);
    return { state: nextState, events };
  }

  if (nextState.shiftMinutes >= SHIFT_DURATION_MINUTES) {
    events.push({
      kind: 'shift_ended',
      outcome: 'clocked_out',
      reason: 'Completed full 9:00 AM - 5:00 PM shift.',
    });
    return {
      state: {
        ...nextState,
        shiftMinutes: SHIFT_DURATION_MINUTES,
        phase: 'clocked_out',
      },
      events,
    };
  }

  if (nextState.onboardingStep === 'done') {
    if (!isSpawnPausedByBuffs(nextState.activeBuffs)) {
      const nextSpawnCooldown = nextState.spawnCooldownSec - dt;
      if (nextSpawnCooldown <= 0) {
        const period = getWorkdayPeriod(nextState.shiftMinutes);
        const jitter = 0.85 + rng() * 0.3;
        const resetCooldown = Math.max(
          5,
          (config.baseSpawnIntervalSec / period.spawnRateMultiplier) * jitter
        );

        if (getPendingTaskCount(nextState) < MAX_PENDING_TASKS) {
          const spawned = spawnNextRandomTask(nextState, rng);
          const toast = describeTaskForToast(spawned.task);
          events.push({
            kind: 'task_spawned',
            taskId: spawned.task.id,
            app: spawned.task.app,
            title: toast.title,
            body: toast.body,
            urgency: toast.urgency,
          });
          nextState = {
            ...spawned.state,
            spawnCooldownSec: resetCooldown,
          };
        } else {
          nextState = {
            ...nextState,
            spawnCooldownSec: resetCooldown,
          };
        }
      } else {
        nextState = {
          ...nextState,
          spawnCooldownSec: nextSpawnCooldown,
        };
      }
    }

    if (nextState.surprisePrompt.kind === 'none' && nextState.hazard.kind === 'none') {
      const dueSurprise = nextState.scheduledSurprises.find(
        (s) => !s.triggered && nextState.shiftMinutes >= s.triggerAtMin
      );
      if (dueSurprise) {
        nextState = triggerScheduledSurprise(nextState, dueSurprise, events);
      }
    }

    if (
      nextState.hazard.kind === 'none' &&
      nextState.surprisePrompt.kind === 'none' &&
      nextState.shiftMinutes >= 75 &&
      nextState.shiftMinutes <= 450
    ) {
      const nextHazardCheck = nextState.nextHazardCheckSec - dt;
      if (nextHazardCheck <= 0) {
        const checkInterval = 32;
        if (rng() < config.hazardChancePerMinute * 0.5) {
          nextState = {
            ...nextState,
            hazard: {
              kind: 'windows_update',
              secondsLeft: HAZARD_DURATION_SEC,
              postponedCount: nextState.stats.hazardsPostponed,
            },
            nextHazardCheckSec: 85,
          };
          events.push({
            kind: 'hazard_triggered',
            hazard: 'windows_update',
            secondsLeft: HAZARD_DURATION_SEC,
          });
        } else {
          nextState = {
            ...nextState,
            nextHazardCheckSec: checkInterval,
          };
        }
      } else {
        nextState = {
          ...nextState,
          nextHazardCheckSec: nextHazardCheck,
        };
      }
    }
  }

  return { state: nextState, events };
}

export function completeMailTask(
  state: SimulationState,
  taskId: string,
  metrics: MailCompletionMetrics
): SimulationStepResult {
  if (state.phase !== 'active') {
    return { state, events: [] };
  }
  const target = state.tasks.find(
    (t): t is MailTask => t.id === taskId && t.app === 'mail' && t.status === 'pending'
  );
  if (!target) {
    return { state, events: [] };
  }

  const events: SimulationEvent[] = [];

  if (target.mailKind === 'phishing') {
    const nextKpi = clampKpi(state.kpiScore - 6);
    events.push({
      kind: 'phishing_failed',
      taskId,
      subject: target.subject,
      kpiDelta: Math.round((nextKpi - state.kpiScore) * 100) / 100,
    });
    let nextState: SimulationState = {
      ...state,
      kpiScore: nextKpi,
      tasks: state.tasks.map((t) => (t.id === taskId ? { ...t, status: 'missed' } : t)),
      stats: {
        ...state.stats,
        tasksMissed: state.stats.tasksMissed + 1,
        currentStreak: 0,
      },
    };
    nextState = finalizeIfTerminated(
      nextState,
      'IT Security Drill Failed — Reported to InfoSec.',
      events
    );
    return { state: nextState, events };
  }

  const safeWpm = Math.max(0, Math.round(metrics.wpm));
  const safeChars = Math.max(0, Math.round(metrics.charsTyped));
  const safeTypos = Math.max(0, Math.round(metrics.typos));
  const accuracyRatio = safeChars > 0 ? Math.max(0, (safeChars - safeTypos) / safeChars) : 1;

  const basePoints =
    target.mailKind === 'quick'
      ? target.importance === 'high'
        ? 145
        : 110
      : target.importance === 'high'
        ? 175
        : 135;
  const speedBonus = Math.min(80, Math.round(safeWpm * 0.7));
  const accuracyBonus = accuracyRatio >= 0.98 ? 40 : accuracyRatio >= 0.92 ? 20 : 0;
  const baseKpiGain =
    target.mailKind === 'quick'
      ? target.importance === 'high'
        ? 7
        : 5.5
      : target.importance === 'high'
        ? 7.5
        : 6;
  const kpiGain = baseKpiGain + (safeTypos === 0 ? 1 : 0);

  let nextState: SimulationState = {
    ...state,
    tasks: state.tasks.map((t) => (t.id === taskId ? { ...t, status: 'completed' } : t)),
    stats: {
      ...state.stats,
      emailsSent: state.stats.emailsSent + 1,
      totalCharsTyped: state.stats.totalCharsTyped + safeChars,
      totalTypos: state.stats.totalTypos + safeTypos,
      peakWpm: Math.max(state.stats.peakWpm, safeWpm),
      currentWpmSamples: [...state.stats.currentWpmSamples, safeWpm],
    },
  };

  nextState = applyTaskSuccess(
    nextState,
    'mail',
    taskId,
    basePoints + speedBonus + accuracyBonus,
    kpiGain,
    events
  );

  if (nextState.onboardingStep === 'mail_intro' && taskId.startsWith('onboard-')) {
    nextState = advanceOnboardingStep(nextState, events);
  }

  return { state: nextState, events };
}

export function reportMailPhishing(state: SimulationState, taskId: string): MailPhishingResult {
  if (state.phase !== 'active') {
    return { state, events: [], accepted: false, wasPhishing: false, reason: 'Shift is not active.' };
  }
  const target = state.tasks.find(
    (t): t is MailTask => t.id === taskId && t.app === 'mail' && t.status === 'pending'
  );
  if (!target) {
    return { state, events: [], accepted: false, wasPhishing: false, reason: 'Email not found.' };
  }

  const events: SimulationEvent[] = [];

  if (target.mailKind !== 'phishing') {
    const nextKpi = clampKpi(state.kpiScore - 3);
    let nextState: SimulationState = {
      ...state,
      kpiScore: nextKpi,
    };
    nextState = finalizeIfTerminated(
      nextState,
      'Repeated false phishing reports dropped shift KPI to zero.',
      events
    );
    return {
      state: nextState,
      events,
      accepted: false,
      wasPhishing: false,
      reason: 'False positive: that was a legitimate colleague email!',
    };
  }

  const prevScore = state.stats.score;
  const prevKpi = state.kpiScore;
  let nextState: SimulationState = {
    ...state,
    tasks: state.tasks.map((t) => (t.id === taskId ? { ...t, status: 'completed' } : t)),
    stats: {
      ...state.stats,
      phishingCaught: state.stats.phishingCaught + 1,
    },
  };

  nextState = applyTaskSuccess(nextState, 'mail', taskId, 280, 8, events);
  events.push({
    kind: 'phishing_caught',
    taskId,
    subject: target.subject,
    pointsDelta: nextState.stats.score - prevScore,
    kpiDelta: Math.round((nextState.kpiScore - prevKpi) * 100) / 100,
  });

  return {
    state: nextState,
    events,
    accepted: true,
    wasPhishing: true,
  };
}

export function fixSheetCell(
  state: SimulationState,
  taskId: string,
  rowIndex: number,
  colKey: string,
  enteredValue: string | number
): SheetFixResult {
  if (state.phase !== 'active') {
    return { state, accepted: false, completed: false, events: [] };
  }
  const target = state.tasks.find(
    (t): t is SheetTask => t.id === taskId && t.app === 'sheets' && t.status === 'pending'
  );
  if (!target) {
    return { state, accepted: false, completed: false, events: [] };
  }

  const defectIndex = target.defects.findIndex(
    (d) => !d.fixed && d.rowIndex === rowIndex && d.colKey === colKey
  );
  if (defectIndex === -1) {
    return { state, accepted: false, completed: false, events: [] };
  }

  const defect = target.defects[defectIndex]!;
  const isFlagShortcut =
    defect.auditKind === 'flag_anomaly' && String(enteredValue).trim().toUpperCase() === 'FLAG';
  const matchesExpected =
    normalizeComparableValue(enteredValue) === normalizeComparableValue(defect.expectedValue);

  if (!isFlagShortcut && !matchesExpected) {
    return { state, accepted: false, completed: false, events: [] };
  }

  const displayValue = defect.resolvedDisplayValue ?? defect.expectedValue;
  const updatedDefects = target.defects.map((d, idx) =>
    idx === defectIndex ? { ...d, fixed: true, currentValue: displayValue } : d
  );
  const updatedRows = target.rows.map((row, idx) =>
    idx === rowIndex ? { ...row, [colKey]: displayValue } : row
  );
  const allFixed = updatedDefects.every((d) => d.fixed);

  const updatedTask: SheetTask = {
    ...target,
    rows: updatedRows,
    defects: updatedDefects,
    status: allFixed ? 'completed' : 'pending',
  };

  let nextState: SimulationState = {
    ...state,
    tasks: state.tasks.map((t) => (t.id === taskId ? updatedTask : t)),
  };

  const events: SimulationEvent[] = [];
  if (allFixed) {
    nextState = {
      ...nextState,
      stats: {
        ...nextState.stats,
        sheetsAudited: nextState.stats.sheetsAudited + 1,
      },
    };
    nextState = applyTaskSuccess(nextState, 'sheets', taskId, 190, 7, events);
    if (nextState.onboardingStep === 'sheets_intro' && taskId.startsWith('onboard-')) {
      nextState = advanceOnboardingStep(nextState, events);
    }
  }

  return { state: nextState, accepted: true, completed: allFixed, events };
}

export function flagSheetAnomaly(
  state: SimulationState,
  taskId: string,
  rowIndex: number,
  colKey: string
): SheetFixResult {
  const target = state.tasks.find(
    (t): t is SheetTask => t.id === taskId && t.app === 'sheets' && t.status === 'pending'
  );
  if (!target) {
    return { state, accepted: false, completed: false, events: [] };
  }
  const defect = target.defects.find(
    (d) => !d.fixed && d.rowIndex === rowIndex && d.colKey === colKey
  );
  if (!defect || defect.auditKind !== 'flag_anomaly') {
    return { state, accepted: false, completed: false, events: [] };
  }
  return fixSheetCell(state, taskId, rowIndex, colKey, 'FLAG');
}

export function placeCalendarPiece(
  state: SimulationState,
  taskId: string,
  anchorCol: number,
  anchorRow: number,
  rotation?: CalendarRotation
): CalendarPlaceResult {
  if (state.phase !== 'active') {
    return {
      state,
      accepted: false,
      reason: 'Shift is not active.',
      events: [],
      linesCleared: 0,
      clearedRows: [],
      clearedCols: [],
    };
  }
  const target = state.tasks.find(
    (t): t is CalendarTask => t.id === taskId && t.app === 'calendar' && t.status === 'pending'
  );
  if (!target) {
    return {
      state,
      accepted: false,
      reason: 'Meeting invite not found.',
      events: [],
      linesCleared: 0,
      clearedRows: [],
      clearedCols: [],
    };
  }

  const effectiveRotation = rotation ?? target.rotation;
  const validation = validateCalendarPiecePlacement(
    state.calendarBoard,
    target,
    anchorCol,
    anchorRow,
    effectiveRotation
  );
  if (!validation.valid) {
    return {
      state,
      accepted: false,
      reason: validation.reason,
      events: [],
      linesCleared: 0,
      clearedRows: [],
      clearedCols: [],
    };
  }

  const nextBoard = cloneCalendarBoard(state.calendarBoard);
  validation.cells.forEach((cell, idx) => {
    const boardRow = nextBoard[cell.row];
    if (boardRow) {
      boardRow[cell.col] = {
        id: `${target.id}-c${idx}`,
        title: target.title,
        organizer: target.organizer,
        color: target.color,
        fixed: false,
        groupId: target.id,
      };
    }
  });

  for (const rowIdx of validation.clearedRows) {
    const boardRow = nextBoard[rowIdx];
    if (boardRow) {
      for (let col = 0; col < CALENDAR_DAYS; col += 1) {
        boardRow[col] = null;
      }
    }
  }

  for (const colIdx of validation.clearedCols) {
    for (let row = 0; row < CALENDAR_HOURS; row += 1) {
      const boardRow = nextBoard[row];
      if (boardRow) {
        boardRow[colIdx] = null;
      }
    }
  }

  const linesCleared = validation.clearedRows.length + validation.clearedCols.length;
  const events: SimulationEvent[] = [];

  let nextState: SimulationState = {
    ...state,
    calendarBoard: nextBoard,
    heldCalendarTaskId: state.heldCalendarTaskId === taskId ? null : state.heldCalendarTaskId,
    tasks: state.tasks.map((t) =>
      t.id === taskId ? { ...t, rotation: effectiveRotation, status: 'completed' } : t
    ),
    stats: {
      ...state.stats,
      meetingsScheduled: state.stats.meetingsScheduled + 1,
      calendarLinesCleared: state.stats.calendarLinesCleared + linesCleared,
    },
  };

  nextState = applyTaskSuccess(nextState, 'calendar', taskId, 160, 5.5, events);

  if (linesCleared > 0) {
    const baseLinePoints = linesCleared === 1 ? 280 : linesCleared === 2 ? 650 : 1100;
    const bonusKpi = linesCleared === 1 ? 5 : linesCleared === 2 ? 10 : 15;
    const multiplier = getActiveScoreMultiplier(nextState.activeBuffs);
    const bonusPoints = Math.round(baseLinePoints * multiplier);
    const kpiAfter = clampKpi(nextState.kpiScore + bonusKpi);
    const actualKpiDelta = Math.round((kpiAfter - nextState.kpiScore) * 100) / 100;

    nextState = {
      ...nextState,
      kpiScore: kpiAfter,
      stats: {
        ...nextState.stats,
        score: nextState.stats.score + bonusPoints,
      },
    };
    events.push({
      kind: 'calendar_lines_cleared',
      taskId,
      linesCleared,
      clearedRows: validation.clearedRows,
      clearedCols: validation.clearedCols,
      bonusPoints,
      bonusKpi: actualKpiDelta,
    });
  }

  let autoArchivedCol: number | undefined;
  if (countOccupiedCells(nextState.calendarBoard) >= AUTO_ARCHIVE_OCCUPANCY_THRESHOLD) {
    const pendingCalendars = nextState.tasks.filter(
      (t): t is CalendarTask => t.app === 'calendar' && t.status === 'pending'
    );
    const blocked = pendingCalendars.some((cal) => !hasAnyValidPlacement(nextState.calendarBoard, cal));
    if (blocked) {
      const archived = autoArchiveFullestDayColumn(nextState.calendarBoard);
      autoArchivedCol = archived.archivedCol;
      nextState = {
        ...nextState,
        calendarBoard: archived.board,
      };
    }
  }

  if (nextState.onboardingStep === 'calendar_intro' && taskId.startsWith('onboard-')) {
    nextState = advanceOnboardingStep(nextState, events);
  }

  return {
    state: nextState,
    accepted: true,
    events,
    linesCleared,
    clearedRows: validation.clearedRows,
    clearedCols: validation.clearedCols,
    autoArchivedCol,
  };
}

export function rotateCalendarTask(state: SimulationState, taskId: string): SimulationStepResult {
  if (state.phase !== 'active') {
    return { state, events: [] };
  }
  const target = state.tasks.find(
    (t): t is CalendarTask => t.id === taskId && t.app === 'calendar' && t.status === 'pending'
  );
  if (!target) {
    return { state, events: [] };
  }
  const nextRotation = ((target.rotation + 1) % 4) as CalendarRotation;
  return {
    events: [],
    state: {
      ...state,
      tasks: state.tasks.map((t) =>
        t.id === taskId && t.app === 'calendar' ? { ...t, rotation: nextRotation } : t
      ),
    },
  };
}

export function toggleHoldCalendarTask(
  state: SimulationState,
  taskId: string
): CalendarHoldResult {
  if (state.phase !== 'active') {
    return { state, events: [], heldTaskId: state.heldCalendarTaskId, changed: false };
  }
  if (state.heldCalendarTaskId === taskId) {
    return {
      state: { ...state, heldCalendarTaskId: null },
      events: [],
      heldTaskId: null,
      changed: true,
    };
  }
  const target = state.tasks.find(
    (t): t is CalendarTask => t.id === taskId && t.app === 'calendar' && t.status === 'pending'
  );
  if (!target) {
    return { state, events: [], heldTaskId: state.heldCalendarTaskId, changed: false };
  }

  const updatedTasks = state.tasks.map((t): OfficeTask => {
    if (t.id !== taskId || t.app !== 'calendar' || t.holdBonusUsed) {
      return t;
    }
    return {
      ...t,
      dueAtMin: Math.min(SHIFT_DURATION_MINUTES + 15, t.dueAtMin + 15),
      holdBonusUsed: true,
    };
  });

  return {
    state: {
      ...state,
      tasks: updatedTasks,
      heldCalendarTaskId: taskId,
    },
    events: [],
    heldTaskId: taskId,
    changed: true,
  };
}

export function resolveChatTriage(
  state: SimulationState,
  taskId: string,
  replyId: string
): ChatTriageResult {
  if (state.phase !== 'active') {
    return { state, accepted: false, events: [] };
  }
  const target = state.tasks.find(
    (t): t is ChatTask =>
      t.id === taskId && t.app === 'chat' && t.status === 'pending' && Boolean(t.replies)
  );
  if (!target || !target.replies) {
    return { state, accepted: false, events: [] };
  }

  const option = target.replies.find((r) => r.id === replyId);
  if (!option) {
    return { state, accepted: false, events: [] };
  }

  const events: SimulationEvent[] = [];
  let nextState: SimulationState = {
    ...state,
    tasks: state.tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            status: 'completed',
            resolvedReply: option.text,
            followUpMessage: option.responseText,
          }
        : t
    ),
    stats: {
      ...state.stats,
      chatsResolved: state.stats.chatsResolved + 1,
    },
  };

  if (option.quality === 'optimal') {
    nextState = applyTaskSuccess(nextState, 'chat', taskId, 150, 6, events);
  } else if (option.quality === 'neutral') {
    const multiplier = getActiveScoreMultiplier(nextState.activeBuffs);
    const pts = Math.round(70 * multiplier);
    const nextKpi = clampKpi(nextState.kpiScore + 2.5);
    events.push({
      kind: 'task_completed',
      taskId,
      app: 'chat',
      pointsDelta: pts,
      kpiDelta: Math.round((nextKpi - nextState.kpiScore) * 100) / 100,
    });
    nextState = {
      ...nextState,
      kpiScore: nextKpi,
      stats: {
        ...nextState.stats,
        tasksCompleted: nextState.stats.tasksCompleted + 1,
        score: nextState.stats.score + pts,
      },
    };
  } else {
    const nextKpi = clampKpi(nextState.kpiScore - 5);
    events.push({
      kind: 'task_completed',
      taskId,
      app: 'chat',
      pointsDelta: 0,
      kpiDelta: Math.round((nextKpi - nextState.kpiScore) * 100) / 100,
    });
    nextState = {
      ...nextState,
      kpiScore: nextKpi,
      stats: {
        ...nextState.stats,
        tasksCompleted: nextState.stats.tasksCompleted + 1,
        currentStreak: 0,
      },
    };
    nextState = finalizeIfTerminated(
      nextState,
      'Critical WorkChat escalation blunder dropped KPI to zero.',
      events
    );
  }

  return { state: nextState, accepted: true, quality: option.quality, events };
}

export function resolveChatCrossApp(
  state: SimulationState,
  taskId: string,
  submittedValue: string
): ChatCrossAppResult {
  if (state.phase !== 'active') {
    return { state, accepted: false, events: [] };
  }
  const target = state.tasks.find(
    (t): t is ChatTask =>
      t.id === taskId &&
      t.app === 'chat' &&
      t.status === 'pending' &&
      targetHasExpectedValue(t)
  );
  if (!target || !target.expectedValue) {
    return { state, accepted: false, events: [] };
  }

  if (normalizeComparableValue(submittedValue) !== normalizeComparableValue(target.expectedValue)) {
    return { state, accepted: false, events: [] };
  }

  const events: SimulationEvent[] = [];
  let nextState: SimulationState = {
    ...state,
    tasks: state.tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            status: 'completed',
            resolvedReply: submittedValue.trim(),
            followUpMessage: 'Verified — thanks for pulling that exact figure!',
          }
        : t
    ),
    stats: {
      ...state.stats,
      chatsResolved: state.stats.chatsResolved + 1,
      crossAppResolved: state.stats.crossAppResolved + 1,
    },
  };

  nextState = applyTaskSuccess(nextState, 'chat', taskId, 210, 7.5, events);

  if (nextState.onboardingStep === 'chat_intro' && taskId.startsWith('onboard-')) {
    nextState = advanceOnboardingStep(nextState, events);
  }

  return { state: nextState, accepted: true, events };
}

function targetHasExpectedValue(task: ChatTask): boolean {
  return typeof task.expectedValue === 'string' && task.expectedValue.length > 0;
}

export function resolveSlideElement(
  state: SimulationState,
  taskId: string,
  elementId: string,
  payload: SlideFixPayload
): SlideFixResult {
  if (state.phase !== 'active') {
    return {
      state,
      events: [],
      accepted: false,
      completed: false,
      reason: 'Shift is not active.',
    };
  }

  const target = state.tasks.find(
    (t): t is SlideTask => t.id === taskId && t.app === 'slides' && t.status === 'pending'
  );
  if (!target) {
    return {
      state,
      events: [],
      accepted: false,
      completed: false,
      reason: 'Slide deck not found.',
    };
  }

  const elementIndex = target.elements.findIndex(
    (el) => el.id === elementId && el.interactive && !el.resolved
  );
  if (elementIndex === -1) {
    return {
      state,
      events: [],
      accepted: false,
      completed: false,
      reason: 'Slide element is already resolved or not editable.',
    };
  }

  const element = target.elements[elementIndex]!;
  let resolvedElement = element;

  if (payload.kind === 'align') {
    if (
      element.issueKind !== 'align_element' ||
      typeof element.targetX !== 'number' ||
      typeof element.targetY !== 'number' ||
      !Number.isFinite(payload.x) ||
      !Number.isFinite(payload.y)
    ) {
      return {
        state,
        events: [],
        accepted: false,
        completed: false,
        reason: 'Align closer to the pink Smart Guides.',
      };
    }
    const withinX = Math.abs(payload.x - element.targetX) <= SLIDE_SNAP_TOLERANCE_PX;
    const withinY = Math.abs(payload.y - element.targetY) <= SLIDE_SNAP_TOLERANCE_PX;
    if (!withinX || !withinY) {
      return {
        state,
        events: [],
        accepted: false,
        completed: false,
        reason: 'Align closer to the pink Smart Guides.',
      };
    }
    resolvedElement = {
      ...element,
      x: element.targetX,
      y: element.targetY,
      resolved: true,
    };
  } else if (payload.kind === 'insert_chart') {
    if (element.issueKind !== 'insert_chart' || !element.chartOptions) {
      return {
        state,
        events: [],
        accepted: false,
        completed: false,
        reason: 'That chart does not match the slide topic.',
      };
    }
    const option = element.chartOptions.find((opt) => opt.id === payload.optionId);
    if (!option || !option.correct) {
      return {
        state,
        events: [],
        accepted: false,
        completed: false,
        reason: 'That chart does not match the slide topic.',
      };
    }
    resolvedElement = {
      ...element,
      kind: 'chart',
      label: option.label,
      bodyText: option.subtitle,
      chartVisual: option.visual,
      resolved: true,
    };
  } else {
    if (
      element.issueKind !== 'fix_typo' ||
      typeof element.correctWord !== 'string' ||
      typeof element.typoWord !== 'string'
    ) {
      return {
        state,
        events: [],
        accepted: false,
        completed: false,
        reason: 'Check spelling and try again.',
      };
    }
    const normalizedInput = payload.text.trim().toLowerCase();
    const normalizedExpected = element.correctWord.trim().toLowerCase();
    if (normalizedInput !== normalizedExpected) {
      return {
        state,
        events: [],
        accepted: false,
        completed: false,
        reason: 'Check spelling and try again.',
      };
    }
    resolvedElement = {
      ...element,
      bodyText: element.bodyText.replace(element.typoWord, element.correctWord),
      resolved: true,
    };
  }

  const updatedElements = target.elements.map((el, idx) =>
    idx === elementIndex ? resolvedElement : el
  );
  const allResolved = updatedElements.every((el) => !el.interactive || el.resolved);
  const updatedTask: SlideTask = {
    ...target,
    elements: updatedElements,
    status: allResolved ? 'completed' : 'pending',
  };

  let nextState: SimulationState = {
    ...state,
    tasks: state.tasks.map((t) => (t.id === taskId ? updatedTask : t)),
  };

  const events: SimulationEvent[] = [];
  if (allResolved) {
    nextState = {
      ...nextState,
      stats: {
        ...nextState.stats,
        slidesPolished: nextState.stats.slidesPolished + 1,
      },
    };
    nextState = applyTaskSuccess(nextState, 'slides', taskId, 240, 6, events);
    if (nextState.onboardingStep === 'slides_intro' && taskId.startsWith('onboard-')) {
      nextState = advanceOnboardingStep(nextState, events);
    }
  }

  return {
    state: nextState,
    events,
    accepted: true,
    completed: allResolved,
  };
}

export function activateTool(state: SimulationState, toolId: ToolId): ToolActivationResult {
  if (state.phase !== 'active') {
    return { state, activated: false, reason: 'Shift is not active.', events: [] };
  }
  const tool = state.tools[toolId];
  if (tool.charges <= 0) {
    return { state, activated: false, reason: 'No charges available.', events: [] };
  }
  if (tool.activeRemainingSec > 0) {
    return { state, activated: false, reason: 'Tool is already active.', events: [] };
  }
  if (tool.cooldownRemainingSec > 0) {
    return { state, activated: false, reason: 'Tool is cooling down.', events: [] };
  }

  if (toolId === 'dnd') {
    const events: SimulationEvent[] = [{ kind: 'tool_activated', toolId: 'dnd' }];
    return {
      activated: true,
      events,
      state: {
        ...state,
        tools: {
          ...state.tools,
          dnd: {
            ...tool,
            charges: tool.charges - 1,
            activeRemainingSec: DND_DURATION_SEC,
            cooldownRemainingSec: DND_COOLDOWN_SEC,
          },
        },
      },
    };
  }

  const pendingMails = state.tasks.filter(
    (t): t is MailTask =>
      t.app === 'mail' && t.status === 'pending' && t.mailKind !== 'phishing'
  );
  if (pendingMails.length === 0) {
    return {
      state,
      activated: false,
      reason: 'No legitimate pending emails to auto-reply.',
      events: [],
    };
  }

  pendingMails.sort((a, b) => {
    if (a.dueAtMin !== b.dueAtMin) {
      return a.dueAtMin - b.dueAtMin;
    }
    if (a.importance !== b.importance) {
      return a.importance === 'high' ? -1 : 1;
    }
    return 0;
  });

  const mostUrgent = pendingMails[0]!;
  const stateWithSpentCharge: SimulationState = {
    ...state,
    tools: {
      ...state.tools,
      quick_template: {
        ...tool,
        charges: tool.charges - 1,
        cooldownRemainingSec: QUICK_TEMPLATE_COOLDOWN_SEC,
      },
    },
  };

  const completed = completeMailTask(stateWithSpentCharge, mostUrgent.id, {
    wpm: 95,
    charsTyped: mostUrgent.replyTemplate.length,
    typos: 0,
  });

  return {
    state: completed.state,
    activated: true,
    completedTaskId: mostUrgent.id,
    events: [{ kind: 'tool_activated', toolId: 'quick_template' }, ...completed.events],
  };
}

export function postponeHazard(state: SimulationState): HazardPostponeResult {
  if (state.phase !== 'active' || state.hazard.kind !== 'windows_update') {
    return { state, postponed: false, events: [] };
  }

  const nextPostponedCount = state.stats.hazardsPostponed + 1;
  const nextKpi = clampKpi(state.kpiScore + 4);
  return {
    postponed: true,
    events: [{ kind: 'hazard_postponed', postponedCount: nextPostponedCount }],
    state: {
      ...state,
      kpiScore: nextKpi,
      hazard: { kind: 'none' },
      nextHazardCheckSec: 75,
      stats: {
        ...state.stats,
        hazardsPostponed: nextPostponedCount,
        score: state.stats.score + 120,
      },
    },
  };
}

function autoCompleteOldestSheet(
  state: SimulationState,
  events: SimulationEvent[]
): { state: SimulationState; completed: boolean } {
  const pendingSheets = state.tasks.filter(
    (t): t is SheetTask => t.app === 'sheets' && t.status === 'pending'
  );
  if (pendingSheets.length === 0) {
    return { state, completed: false };
  }
  pendingSheets.sort((a, b) => a.dueAtMin - b.dueAtMin);
  const target = pendingSheets[0]!;

  let working = state;
  for (const defect of target.defects) {
    if (!defect.fixed) {
      const res = fixSheetCell(
        working,
        target.id,
        defect.rowIndex,
        defect.colKey,
        defect.auditKind === 'flag_anomaly' ? 'FLAG' : defect.expectedValue
      );
      working = res.state;
      events.push(...res.events);
    }
  }
  return { state: working, completed: true };
}

function autoCompleteOldestLegitMail(
  state: SimulationState,
  events: SimulationEvent[]
): { state: SimulationState; completed: boolean } {
  const pendingMails = state.tasks.filter(
    (t): t is MailTask =>
      t.app === 'mail' && t.status === 'pending' && t.mailKind !== 'phishing'
  );
  if (pendingMails.length === 0) {
    return { state, completed: false };
  }
  pendingMails.sort((a, b) => a.dueAtMin - b.dueAtMin);
  const target = pendingMails[0]!;
  const res = completeMailTask(state, target.id, {
    wpm: 88,
    charsTyped: target.replyTemplate.length,
    typos: 0,
  });
  events.push(...res.events);
  return { state: res.state, completed: true };
}

export function resolveSurprisePrompt(
  state: SimulationState,
  choiceId: string
): SurpriseResolveResult {
  if (state.phase !== 'active' || state.surprisePrompt.kind === 'none') {
    return { state, events: [], resolved: false, choiceId };
  }

  const promptKind = state.surprisePrompt.kind;
  const events: SimulationEvent[] = [];

  if (promptKind === 'coffee_run') {
    if (choiceId === 'take_break') {
      const nextKpi = clampKpi(state.kpiScore + 10);
      const kpiDelta = Math.round((nextKpi - state.kpiScore) * 100) / 100;
      const filteredBuffs = state.activeBuffs.filter((b) => b.kind !== 'coffee_boost');
      const summary = 'Coffee Boost active! +10 KPI, 15s spawn pause, and 1.5x score for 45s.';
      events.push({
        kind: 'surprise_resolved',
        surpriseKind: 'coffee_run',
        choiceId,
        summary,
        pointsDelta: 0,
        kpiDelta,
      });
      return {
        resolved: true,
        choiceId,
        summary,
        events,
        state: {
          ...state,
          kpiScore: nextKpi,
          surprisePrompt: { kind: 'none' },
          activeBuffs: [
            ...filteredBuffs,
            {
              kind: 'coffee_boost',
              remainingSec: COFFEE_BOOST_DURATION_SEC,
              spawnPauseRemainingSec: COFFEE_BOOST_SPAWN_PAUSE_SEC,
              scoreMultiplier: 1.5,
            },
          ],
          stats: {
            ...state.stats,
            surprisesCompleted: state.stats.surprisesCompleted + 1,
          },
        },
      };
    }

    if (choiceId === 'keep_grinding') {
      const quickTool = state.tools.quick_template;
      const nextCharges = Math.min(quickTool.maxCharges, quickTool.charges + 1);
      const summary = 'Kept grinding! +250 pts and +1 Quick Template charge.';
      events.push({
        kind: 'surprise_resolved',
        surpriseKind: 'coffee_run',
        choiceId,
        summary,
        pointsDelta: 250,
        kpiDelta: 0,
      });
      return {
        resolved: true,
        choiceId,
        summary,
        events,
        state: {
          ...state,
          surprisePrompt: { kind: 'none' },
          tools: {
            ...state.tools,
            quick_template: {
              ...quickTool,
              charges: nextCharges,
            },
          },
          stats: {
            ...state.stats,
            score: state.stats.score + 250,
            surprisesCompleted: state.stats.surprisesCompleted + 1,
          },
        },
      };
    }

    return { state, events: [], resolved: false, choiceId };
  }

  if (promptKind === 'intern_relief') {
    if (choiceId === 'accept_mail') {
      const baseCleared: SimulationState = {
        ...state,
        surprisePrompt: { kind: 'none' },
      };
      const done = autoCompleteOldestLegitMail(baseCleared, events);
      if (done.completed) {
        const summary = 'Maya cleared your oldest Mail 365 thread!';
        events.push({
          kind: 'surprise_resolved',
          surpriseKind: 'intern_relief',
          choiceId,
          summary,
          pointsDelta: 0,
          kpiDelta: 0,
        });
        return {
          resolved: true,
          choiceId,
          summary,
          events,
          state: {
            ...done.state,
            stats: {
              ...done.state.stats,
              surprisesCompleted: done.state.stats.surprisesCompleted + 1,
            },
          },
        };
      }
      const nextKpi = clampKpi(state.kpiScore + 4);
      const kpiDelta = Math.round((nextKpi - state.kpiScore) * 100) / 100;
      const summary = 'Inbox already clear — Maya sent kudos (+150 pts, +4 KPI).';
      events.push({
        kind: 'surprise_resolved',
        surpriseKind: 'intern_relief',
        choiceId,
        summary,
        pointsDelta: 150,
        kpiDelta,
      });
      return {
        resolved: true,
        choiceId,
        summary,
        events,
        state: {
          ...baseCleared,
          kpiScore: nextKpi,
          stats: {
            ...baseCleared.stats,
            score: baseCleared.stats.score + 150,
            surprisesCompleted: baseCleared.stats.surprisesCompleted + 1,
          },
        },
      };
    }

    if (choiceId === 'accept_sheet') {
      const baseCleared: SimulationState = {
        ...state,
        surprisePrompt: { kind: 'none' },
      };
      const done = autoCompleteOldestSheet(baseCleared, events);
      if (done.completed) {
        const summary = 'Maya audited your oldest Sheets 365 workbook!';
        events.push({
          kind: 'surprise_resolved',
          surpriseKind: 'intern_relief',
          choiceId,
          summary,
          pointsDelta: 0,
          kpiDelta: 0,
        });
        return {
          resolved: true,
          choiceId,
          summary,
          events,
          state: {
            ...done.state,
            stats: {
              ...done.state.stats,
              surprisesCompleted: done.state.stats.surprisesCompleted + 1,
            },
          },
        };
      }
      const nextKpi = clampKpi(state.kpiScore + 4);
      const kpiDelta = Math.round((nextKpi - state.kpiScore) * 100) / 100;
      const summary = 'No sheets queued — Maya sent kudos (+150 pts, +4 KPI).';
      events.push({
        kind: 'surprise_resolved',
        surpriseKind: 'intern_relief',
        choiceId,
        summary,
        pointsDelta: 150,
        kpiDelta,
      });
      return {
        resolved: true,
        choiceId,
        summary,
        events,
        state: {
          ...baseCleared,
          kpiScore: nextKpi,
          stats: {
            ...baseCleared.stats,
            score: baseCleared.stats.score + 150,
            surprisesCompleted: baseCleared.stats.surprisesCompleted + 1,
          },
        },
      };
    }

    if (choiceId === 'decline') {
      const summary = 'Handled it solo! +150 pts independent ownership credit.';
      events.push({
        kind: 'surprise_resolved',
        surpriseKind: 'intern_relief',
        choiceId,
        summary,
        pointsDelta: 150,
        kpiDelta: 0,
      });
      return {
        resolved: true,
        choiceId,
        summary,
        events,
        state: {
          ...state,
          surprisePrompt: { kind: 'none' },
          stats: {
            ...state.stats,
            score: state.stats.score + 150,
            surprisesCompleted: state.stats.surprisesCompleted + 1,
          },
        },
      };
    }

    return { state, events: [], resolved: false, choiceId };
  }

  if (promptKind === 'vpn_reconnect' && choiceId === 'reconnect') {
    const nextKpi = clampKpi(state.kpiScore + 3);
    const kpiDelta = Math.round((nextKpi - state.kpiScore) * 100) / 100;
    const summary = 'VPN restored cleanly! +120 pts and +3 KPI.';
    events.push({
      kind: 'surprise_resolved',
      surpriseKind: 'vpn_reconnect',
      choiceId,
      summary,
      pointsDelta: 120,
      kpiDelta,
    });
    return {
      resolved: true,
      choiceId,
      summary,
      events,
      state: {
        ...state,
        kpiScore: nextKpi,
        surprisePrompt: { kind: 'none' },
        stats: {
          ...state.stats,
          score: state.stats.score + 120,
          surprisesCompleted: state.stats.surprisesCompleted + 1,
        },
      },
    };
  }

  return { state, events: [], resolved: false, choiceId };
}
