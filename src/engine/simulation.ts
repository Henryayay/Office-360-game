import {
  CALENDAR_DAYS,
  CALENDAR_HOURS,
  DIFFICULTY_CONFIG,
  DIFFICULTY_ORDER,
  INITIAL_KPI_SCORE,
  KPI_TIERS,
  POLYOMINO_SHAPES,
  SHIFT_DURATION_MINUTES,
  SHIFT_MODIFIER_CONFIG,
  SHIFT_START_HOUR,
  SLIDE_SNAP_TOLERANCE_BY_DIFFICULTY,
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
  type ComplexityTier,
  type DifficultyId,
  type KpiTierConfig,
  type MailTask,
  type OfficeTask,
  type OnboardingStepId,
  type ScheduledSurprise,
  type SheetCrossAppQuery,
  type SheetTask,
  type ShiftGrade,
  type ShiftModifierId,
  type ShiftStats,
  type SimulationEvent,
  type SimulationState,
  type SlideElement,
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
  MAIL_TEMPLATES,
  SHEET_TEMPLATES,
  SLIDE_TEMPLATES,
  createOnboardingCalendarTask,
  createOnboardingChatTask,
  createOnboardingMailTask,
  createOnboardingSheetTask,
  createOnboardingSlideTask,
  getInitialFixedCalendarCells,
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
  reason?: string;
  kpiDelta?: number;
}

export interface CalendarPieceValidation {
  valid: boolean;
  reason?: string;
  outOfBounds?: boolean;
  cells: CellOffset[];
  clearedRows: number[];
  clearedCols: number[];
}

export interface CalendarPlaceResult extends SimulationStepResult {
  accepted: boolean;
  reason?: string;
  kpiDelta?: number;
  linesCleared: number;
  clearedRows: number[];
  clearedCols: number[];
  autoArchivedCol?: number;
  autoArchivedCols?: number[];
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
  reason?: string;
  kpiDelta?: number;
}

export interface SlideFixResult extends SimulationStepResult {
  accepted: boolean;
  completed: boolean;
  reason?: string;
  kpiDelta?: number;
  mistakePenalty?: boolean;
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
const CALENDAR_ESCALATION_THRESHOLDS = [105, 240, 330] as const;

export function getToolRemainingRunUses(tool: ToolState): number {
  if (tool.runCap === null) {
    return Infinity;
  }
  return Math.max(0, tool.runCap - tool.usesThisRun);
}

export function getToolEarnableCharges(tool: ToolState): number {
  const budgetCap =
    tool.runCap === null
      ? tool.maxCharges
      : Math.min(tool.maxCharges, getToolRemainingRunUses(tool));
  return Math.max(0, budgetCap - tool.charges);
}

export function getTaskComplexityTier(
  difficulty: DifficultyId,
  shiftMinutes: number
): ComplexityTier {
  if (difficulty === 'intern') {
    return shiftMinutes < 240 ? 1 : 2;
  }
  if (difficulty === 'analyst') {
    if (shiftMinutes < 105) {
      return 1;
    }
    return shiftMinutes < 330 ? 2 : 3;
  }
  if (difficulty === 'manager') {
    return shiftMinutes < 180 ? 2 : 3;
  }
  return shiftMinutes < 105 ? 2 : 3;
}

function shuffleWithRng<T>(items: readonly T[], rng: Rng): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

function normalizeWordToken(word: string): string {
  return word
    .trim()
    .replace(/^[^a-zA-Z0-9%$]+|[^a-zA-Z0-9%$]+$/g, '')
    .toLowerCase();
}

function matchesSlideDataValue(submitted: string, expected: string): boolean {
  const normSub = normalizeComparableValue(submitted);
  const normExp = normalizeComparableValue(expected);
  if (normSub.length === 0) {
    return false;
  }
  if (normSub === normExp) {
    return true;
  }
  const tokenMatch = expected.match(/[-+]?\$?\d[\d,.]*%?[kKmMbBxX]?/);
  if (tokenMatch) {
    const coreToken = normalizeComparableValue(tokenMatch[0]);
    if (coreToken.length > 0 && normSub === coreToken) {
      return true;
    }
    const coreNoPct = coreToken.replace(/%$/, '');
    const subNoPct = normSub.replace(/%$/, '');
    if (coreNoPct.length > 0 && subNoPct === coreNoPct) {
      return true;
    }
    const subTokens = submitted.match(/[-+]?\$?\d[\d,.]*%?[kKmMbBxX]?/g);
    if (subTokens && subTokens.length === 1 && subTokens[0]) {
      const subCore = normalizeComparableValue(subTokens[0]);
      if (subCore === coreToken || (coreNoPct.length > 0 && subCore.replace(/%$/, '') === coreNoPct)) {
        return true;
      }
    }
  }
  return false;
}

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
  const runCap = DIFFICULTY_CONFIG[difficulty].quickTemplateRunCap;
  const quickTemplateStartCharges = difficulty === 'intern' ? 2 : 1;
  return {
    dnd: {
      charges: 1,
      maxCharges: 3,
      runCap: null,
      usesThisRun: 0,
      activeRemainingSec: 0,
      cooldownRemainingSec: 0,
      streakProgress: 0,
      streakNeeded: 3,
    },
    quick_template: {
      charges: Math.min(quickTemplateStartCharges, runCap),
      maxCharges: Math.min(3, runCap),
      runCap,
      usesThisRun: 0,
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

export function createInitialCalendarBoard(
  difficulty: DifficultyId = 'analyst'
): CalendarBoardCell[][] {
  const board = createEmptyCalendarBoard();
  for (const seed of getInitialFixedCalendarCells(difficulty)) {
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
  task: Pick<
    CalendarTask,
    'shapeId' | 'rotation' | 'allowedDays' | 'allowedHours' | 'bufferMode' | 'conflictOrganizer' | 'rotationLocked'
  >,
  anchorCol: number,
  anchorRow: number,
  rotation?: CalendarRotation
): CalendarPieceValidation {
  const effectiveRotation = task.rotationLocked ? task.rotation : (rotation ?? task.rotation);
  const offsets = rotateShapeCells(POLYOMINO_SHAPES[task.shapeId], effectiveRotation);
  const cells = offsets.map((offset) => ({
    col: anchorCol + offset.col,
    row: anchorRow + offset.row,
  }));

  if (!Number.isInteger(anchorCol) || !Number.isInteger(anchorRow)) {
    return {
      valid: false,
      outOfBounds: true,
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
        outOfBounds: true,
        reason: 'Meeting block extends outside Mon–Fri 9 AM–5 PM grid.',
        cells,
        clearedRows: [],
        clearedCols: [],
      };
    }
  }

  for (const cell of cells) {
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

  if (task.bufferMode) {
    for (const cell of cells) {
      for (const dRow of [-1, 1] as const) {
        const adjRow = cell.row + dRow;
        if (adjRow < 0 || adjRow >= CALENDAR_HOURS) {
          continue;
        }
        const neighbor = board[adjRow]?.[cell.col];
        if (!neighbor) {
          continue;
        }
        if (task.bufferMode === 'fixed' && neighbor.fixed) {
          return {
            valid: false,
            reason: `Requires a 1-hour buffer around fixed "${neighbor.title}".`,
            cells,
            clearedRows: [],
            clearedCols: [],
          };
        }
        if (task.bufferMode === 'any') {
          return {
            valid: false,
            reason: `Requires a 1-hour buffer around "${neighbor.title}".`,
            cells,
            clearedRows: [],
            clearedCols: [],
          };
        }
      }
    }
  }

  if (task.conflictOrganizer) {
    const usedCols = new Set(cells.map((c) => c.col));
    for (const col of usedCols) {
      for (let row = 0; row < CALENDAR_HOURS; row += 1) {
        const existing = board[row]?.[col];
        if (existing && existing.organizer === task.conflictOrganizer) {
          return {
            valid: false,
            reason: `Cannot schedule on the same day as ${task.conflictOrganizer}.`,
            cells,
            clearedRows: [],
            clearedCols: [],
          };
        }
      }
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

export function hasAnyValidPlacement(
  board: readonly (readonly CalendarBoardCell[])[],
  task: Pick<
    CalendarTask,
    'shapeId' | 'rotation' | 'allowedDays' | 'allowedHours' | 'bufferMode' | 'conflictOrganizer' | 'rotationLocked'
  >
): boolean {
  const rotations: readonly CalendarRotation[] = task.rotationLocked
    ? [task.rotation]
    : ([0, 1, 2, 3] as const);
  for (const rot of rotations) {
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

function clearDayColumn(
  board: readonly (readonly CalendarBoardCell[])[],
  col: number
): CalendarBoardCell[][] {
  const nextBoard = cloneCalendarBoard(board);
  for (let row = 0; row < CALENDAR_HOURS; row += 1) {
    const r = nextBoard[row];
    if (r) {
      r[col] = null;
    }
  }
  return nextBoard;
}

function pickBestColumnToClear(
  board: readonly (readonly CalendarBoardCell[])[],
  tasksToUnblock: readonly Pick<
    CalendarTask,
    'shapeId' | 'rotation' | 'allowedDays' | 'allowedHours' | 'bufferMode' | 'conflictOrganizer' | 'rotationLocked'
  >[]
): { board: CalendarBoardCell[][]; archivedCol: number | undefined } {
  let bestCol = -1;
  let bestUnblocked = -1;
  let bestOccupancy = 0;

  for (let col = 0; col < CALENDAR_DAYS; col += 1) {
    let colCount = 0;
    for (let row = 0; row < CALENDAR_HOURS; row += 1) {
      if (board[row]?.[col]) {
        colCount += 1;
      }
    }
    if (colCount === 0) {
      continue;
    }
    const candidate = clearDayColumn(board, col);
    let unblocked = 0;
    for (const t of tasksToUnblock) {
      if (hasAnyValidPlacement(candidate, t)) {
        unblocked += 1;
      }
    }
    if (
      unblocked > bestUnblocked ||
      (unblocked === bestUnblocked && colCount > bestOccupancy)
    ) {
      bestUnblocked = unblocked;
      bestOccupancy = colCount;
      bestCol = col;
    }
  }

  if (bestCol === -1) {
    return { board: cloneCalendarBoard(board), archivedCol: undefined };
  }
  return { board: clearDayColumn(board, bestCol), archivedCol: bestCol };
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

function getTargetSheetDefectCount(difficulty: DifficultyId, shiftMinutes: number): number {
  if (difficulty === 'intern') {
    return 1;
  }
  if (difficulty === 'analyst') {
    return shiftMinutes < 180 ? 1 : 2;
  }
  if (difficulty === 'manager') {
    return shiftMinutes < 330 ? 2 : 3;
  }
  return shiftMinutes < 105 ? 2 : 3;
}

function spawnSheetTask(
  state: SimulationState,
  rng: Rng
): { state: SimulationState; task: SheetTask } {
  const config = DIFFICULTY_CONFIG[state.difficulty];
  const tpl = pickFromPool(SHEET_TEMPLATES, state.usedContentIds, rng);
  const { id, nextSequenceId } = nextId(state, 'sheet');

  const desiredDefects = getTargetSheetDefectCount(state.difficulty, state.shiftMinutes);
  const activeCount = Math.max(1, Math.min(desiredDefects, tpl.defects.length));
  const activeTemplateDefects = tpl.defects.slice(0, activeCount);
  const inactiveTemplateDefects = tpl.defects.slice(activeCount);

  const rows = tpl.rows.map((r) => ({ ...r }));
  const cellFormulas = tpl.cellFormulas ? { ...tpl.cellFormulas } : undefined;

  // Ensure inactive defects remain clean even if a template stored broken cells
  for (const inactive of inactiveTemplateDefects) {
    const row = rows[inactive.rowIndex];
    if (row && inactive.auditKind !== 'flag_anomaly') {
      row[inactive.colKey] = inactive.resolvedDisplayValue ?? inactive.expectedValue;
    }
  }

  // Inject active defects' broken values into cloned rows
  const defects = activeTemplateDefects.map((d) => {
    const row = rows[d.rowIndex];
    if (row && d.currentValue !== undefined) {
      row[d.colKey] = d.currentValue;
    }
    if (cellFormulas && d.brokenFormulaDisplay) {
      cellFormulas[`${d.rowIndex}:${d.colKey}`] = d.brokenFormulaDisplay;
    }
    return {
      ...d,
      formulaChoices: d.formulaChoices ? shuffleWithRng(d.formulaChoices, rng) : undefined,
      fixed: false,
    };
  });

  const extraDefectMinutes = 8 * Math.max(0, activeCount - 1);
  const sla = Math.round((tpl.slaMinutes + extraDefectMinutes) * config.slaMultiplier);

  const task: SheetTask = {
    id,
    app: 'sheets',
    fileName: tpl.fileName,
    sheetTab: tpl.sheetTab,
    title: tpl.title,
    auditBrief: tpl.auditBrief ?? `Audit ${tpl.title} for calculation, formula, or policy discrepancies.`,
    guided: false,
    auditErrors: 0,
    columns: tpl.columns.map((c) => ({ ...c })),
    rows,
    defects,
    referenceKey: { ...tpl.referenceKey },
    crossAppQueries: tpl.crossAppQueries
      ? tpl.crossAppQueries.map((q) => ({
          ...q,
          acceptedAliases: q.acceptedAliases ? [...q.acceptedAliases] : undefined,
        }))
      : undefined,
    cellFormulas,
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

function sampleCalendarTargetTier(
  difficulty: DifficultyId,
  shiftMinutes: number,
  rng: Rng
): ComplexityTier {
  const phaseIdx = shiftMinutes < 160 ? 0 : shiftMinutes < 320 ? 1 : 2;
  const table: Record<DifficultyId, readonly [readonly [number, number, number], readonly [number, number, number], readonly [number, number, number]]> = {
    intern: [
      [0.85, 0.15, 0],
      [0.55, 0.4, 0.05],
      [0.35, 0.5, 0.15],
    ],
    analyst: [
      [0.5, 0.45, 0.05],
      [0.25, 0.55, 0.2],
      [0.1, 0.5, 0.4],
    ],
    manager: [
      [0.25, 0.55, 0.2],
      [0.1, 0.5, 0.4],
      [0, 0.4, 0.6],
    ],
    vp: [
      [0.1, 0.5, 0.4],
      [0, 0.35, 0.65],
      [0, 0.2, 0.8],
    ],
  };
  const [w1, w2] = table[difficulty][phaseIdx]!;
  const roll = rng();
  if (roll < w1) {
    return 1;
  }
  if (roll < w1 + w2) {
    return 2;
  }
  return 3;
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
  const toCheckable = (tpl: (typeof CALENDAR_TEMPLATES)[number]) => ({
    shapeId: tpl.shapeId,
    rotation: 0 as CalendarRotation,
    allowedDays: tpl.allowedDays,
    allowedHours: tpl.allowedHours,
    bufferMode: tpl.bufferMode,
    conflictOrganizer: tpl.conflictOrganizer,
    rotationLocked: tpl.rotationLocked,
  });

  const findFeasible = (board: readonly (readonly CalendarBoardCell[])[]) =>
    CALENDAR_TEMPLATES.filter(
      (tpl) => !pendingTitles.has(tpl.title) && hasAnyValidPlacement(board, toCheckable(tpl))
    );

  let feasible = findFeasible(workingBoard);
  if (feasible.length === 0) {
    const candidates = CALENDAR_TEMPLATES.filter((tpl) => !pendingTitles.has(tpl.title)).map(
      toCheckable
    );
    const archived = pickBestColumnToClear(workingBoard, candidates);
    workingBoard = archived.board;
    feasible = findFeasible(workingBoard);
  }
  if (feasible.length === 0) {
    return null;
  }

  const targetTier = sampleCalendarTargetTier(state.difficulty, state.shiftMinutes, rng);
  const tierMatched = feasible.filter((tpl) => (tpl.tier ?? 1) === targetTier);
  const pool = tierMatched.length > 0 ? tierMatched : feasible;

  const tpl = pickFromPool(pool, state.usedContentIds, rng);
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
    priority: tpl.priority,
    rotationLocked: tpl.rotationLocked,
    bufferMode: tpl.bufferMode,
    conflictOrganizer: tpl.conflictOrganizer,
    constraintChips: tpl.constraintChips ? [...tpl.constraintChips] : undefined,
    tier: tpl.tier,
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

function difficultyRank(difficulty: DifficultyId): number {
  return DIFFICULTY_ORDER.indexOf(difficulty);
}

function findReferenceableSheet(state: SimulationState): SheetTask | null {
  const queriedSheets = new Set(
    state.tasks
      .filter((t): t is ChatTask => t.app === 'chat' && Boolean(t.sourceSheetName))
      .map((t) => t.sourceSheetName!)
  );
  for (let i = state.tasks.length - 1; i >= 0; i -= 1) {
    const t = state.tasks[i];
    if (
      t &&
      t.app === 'sheets' &&
      (Boolean(t.referenceKey) || Boolean(t.crossAppQueries && t.crossAppQueries.length > 0)) &&
      !queriedSheets.has(t.fileName)
    ) {
      return t;
    }
  }
  return null;
}

function selectCrossAppQuery(
  sheet: SheetTask,
  difficulty: DifficultyId,
  rng: Rng
): SheetCrossAppQuery | null {
  if (!sheet.crossAppQueries || sheet.crossAppQueries.length === 0) {
    return null;
  }
  const rank = difficultyRank(difficulty);
  const eligible = sheet.crossAppQueries.filter(
    (q) => !q.minDifficulty || difficultyRank(q.minDifficulty) <= rank
  );
  const pool = eligible.length > 0 ? eligible : sheet.crossAppQueries;
  // Prefer higher-tier queries matching the current difficulty when available
  const maxRank = Math.max(...pool.map((q) => (q.minDifficulty ? difficultyRank(q.minDifficulty) : 0)));
  const topPool = pool.filter((q) => (q.minDifficulty ? difficultyRank(q.minDifficulty) : 0) === maxRank);
  const chosenPool = topPool.length > 0 ? topPool : pool;
  return chosenPool[Math.floor(rng() * chosenPool.length)] ?? chosenPool[0] ?? null;
}

function spawnChatTask(
  state: SimulationState,
  rng: Rng,
  allowTriage: boolean
): { state: SimulationState; task: ChatTask } | null {
  const config = DIFFICULTY_CONFIG[state.difficulty];
  const refSheet = findReferenceableSheet(state);
  const shouldCrossApp = refSheet !== null && (!allowTriage || rng() < 0.45);

  if (shouldCrossApp && refSheet) {
    const query = selectCrossAppQuery(refSheet, state.difficulty, rng);
    const metricLabel = query?.label ?? refSheet.referenceKey?.label;
    const expectedValue = query?.expectedValue ?? refSheet.referenceKey?.value;
    if (metricLabel && expectedValue) {
      const promptTpl = pickFromPool(CROSS_APP_CHAT_TEMPLATES, [], rng);
      const { id, nextSequenceId } = nextId(state, 'chat');
      const hasUnfixedDefects =
        refSheet.status === 'pending' && refSheet.defects.some((d) => !d.fixed);
      const baseSla = hasUnfixedDefects
        ? Math.max(54, promptTpl.slaMinutes)
        : promptTpl.slaMinutes;
      const sla = Math.round(baseSla * config.slaMultiplier);
      const task: ChatTask = {
        id,
        app: 'chat',
        sender: promptTpl.sender,
        senderRole: promptTpl.senderRole,
        channelLabel: '#finance-ops',
        kind: 'cross_app',
        message: promptTpl.buildMessage(refSheet.fileName, metricLabel),
        expectedValue,
        acceptedAliases: query?.acceptedAliases ? [...query.acceptedAliases] : undefined,
        staleExpectedValue: query?.staleValue,
        wrongAttempts: 0,
        sourceSheetName: refSheet.fileName,
        sourceMetricLabel: metricLabel,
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
  }

  if (!allowTriage) {
    return null;
  }

  const tpl = pickFromPool(CHAT_TRIAGE_TEMPLATES, state.usedContentIds, rng);
  const { id, nextSequenceId } = nextId(state, 'chat');
  const sla = Math.round(tpl.slaMinutes * config.slaMultiplier);

  let selectedReplies = tpl.replies.map((r) => ({ ...r }));
  if (state.difficulty === 'intern' && selectedReplies.length > 3) {
    const optimal = selectedReplies.find((r) => r.quality === 'optimal');
    const neutral = selectedReplies.find((r) => r.quality === 'neutral');
    const blunders = selectedReplies.filter((r) => r.quality === 'blunder');
    const chosenBlunder = blunders[Math.floor(rng() * blunders.length)] ?? blunders[0];
    selectedReplies = [optimal, neutral, chosenBlunder].filter(
      (r): r is NonNullable<typeof r> => Boolean(r)
    );
  }
  const shuffledReplies = shuffleWithRng(selectedReplies, rng);

  const includeFollowUp =
    Boolean(tpl.followUp) &&
    (state.difficulty === 'manager' ||
      state.difficulty === 'vp' ||
      (state.difficulty === 'analyst' && state.shiftMinutes >= 240));

  const task: ChatTask = {
    id,
    app: 'chat',
    sender: tpl.sender,
    senderRole: tpl.senderRole,
    channelLabel: tpl.channelLabel,
    kind: 'triage',
    message: tpl.message,
    replies: shuffledReplies,
    followUp:
      includeFollowUp && tpl.followUp
        ? {
            message: tpl.followUp.message,
            replies: shuffleWithRng(
              tpl.followUp.replies.map((r) => ({ ...r })),
              rng
            ),
            triggered: false,
          }
        : undefined,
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

function getTargetSlideIssueCount(difficulty: DifficultyId, shiftMinutes: number): number {
  if (difficulty === 'intern') {
    return 2;
  }
  if (difficulty === 'analyst') {
    return shiftMinutes < 240 ? 2 : 3;
  }
  return 3;
}

function materializeSlideElement(
  el: SlideElement,
  targetIssues: number,
  rng: Rng
): SlideElement {
  const base: SlideElement = {
    ...el,
    typoSuggestions: el.typoSuggestions ? shuffleWithRng(el.typoSuggestions, rng) : undefined,
    chartOptions: el.chartOptions
      ? shuffleWithRng(
          el.chartOptions.map((opt) => ({ ...opt })),
          rng
        )
      : undefined,
  };

  if (!base.interactive) {
    return base;
  }

  const tier = base.defectTier ?? 1;
  if (tier > targetIssues) {
    // Materialize higher-tier defect pre-resolved so slide stays valid & clean
    const resolved: SlideElement = {
      ...base,
      interactive: false,
      resolved: true,
    };
    if (base.issueKind === 'align_element') {
      resolved.x = base.targetX ?? base.x;
      resolved.y = base.targetY ?? base.y;
    } else if (base.issueKind === 'fix_typo') {
      resolved.bodyText =
        base.cleanBodyText ??
        (base.typoWord && base.correctWord
          ? base.bodyText.replace(base.typoWord, base.correctWord)
          : base.bodyText);
    } else if (base.issueKind === 'fix_data') {
      resolved.bodyText = base.cleanBodyText ?? base.expectedValue ?? base.bodyText;
    } else if (base.issueKind === 'insert_chart' && base.chartOptions) {
      const correctOpt = base.chartOptions.find((opt) => opt.correct);
      if (correctOpt) {
        resolved.kind = 'chart';
        resolved.label = correctOpt.label;
        resolved.bodyText = correctOpt.subtitle;
        resolved.chartVisual = correctOpt.visual;
      }
    }
    return resolved;
  }

  // Active defect: if insert_chart has a pre-placed mismatched chart, render it as 'chart'
  if (base.issueKind === 'insert_chart' && base.wrongChartLabel) {
    return {
      ...base,
      kind: 'chart',
      label: base.wrongChartLabel,
      bodyText: base.wrongChartSubtitle ?? base.bodyText,
      chartVisual: base.wrongChartVisual ?? base.chartVisual,
      resolved: false,
    };
  }

  return { ...base, resolved: false };
}

function spawnSlideTask(
  state: SimulationState,
  rng: Rng
): { state: SimulationState; task: SlideTask } {
  const config = DIFFICULTY_CONFIG[state.difficulty];
  const tpl = pickFromPool(SLIDE_TEMPLATES, state.usedContentIds, rng);
  const { id, nextSequenceId } = nextId(state, 'slide');
  const sla = Math.round(tpl.slaMinutes * config.slaMultiplier);
  const targetIssues = getTargetSlideIssueCount(state.difficulty, state.shiftMinutes);

  const elements = tpl.elements.map((el) => materializeSlideElement(el, targetIssues, rng));
  const totalIssues = elements.filter((el) => el.interactive && !el.resolved).length;

  const task: SlideTask = {
    id,
    app: 'slides',
    deckName: tpl.deckName,
    slideNumber: tpl.slideNumber,
    slideTitle: tpl.slideTitle,
    presenter: tpl.presenter,
    presenterNotes: tpl.presenterNotes ?? tpl.instruction,
    issueKind: tpl.issueKind,
    instruction: tpl.instruction,
    elements,
    totalIssues: Math.max(1, totalIssues),
    mistakes: 0,
    isOnboarding: false,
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
    calendarBoard: createInitialCalendarBoard(difficulty),
    heldCalendarTaskId: null,
    calendarHoldLocked: false,
    calendarEscalationStage: 0,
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
    calendarBoard: createInitialCalendarBoard(difficulty),
    heldCalendarTaskId: null,
    calendarHoldLocked: false,
    calendarEscalationStage: 0,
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
  grantedToolId: ToolId | null;
} {
  const nextTools: Record<ToolId, ToolState> = {
    dnd: { ...tools.dnd },
    quick_template: { ...tools.quick_template },
  };
  const quickEarnable = getToolEarnableCharges(nextTools.quick_template) > 0;
  const dndEarnable = getToolEarnableCharges(nextTools.dnd) > 0;

  let chosen: ToolId | null = null;
  if (
    quickEarnable &&
    (!dndEarnable || nextTools.quick_template.charges <= nextTools.dnd.charges)
  ) {
    chosen = 'quick_template';
  } else if (dndEarnable) {
    chosen = 'dnd';
  }

  if (chosen) {
    nextTools[chosen].charges += 1;
    if (getToolEarnableCharges(nextTools[chosen]) === 0) {
      nextTools[chosen].streakProgress = 0;
    }
  }
  return { tools: nextTools, grantedToolId: chosen };
}

function applyTaskSuccess(
  state: SimulationState,
  app: TaskAppId,
  taskId: string,
  basePoints: number,
  kpiGain: number,
  events: SimulationEvent[],
  options?: { skipQuickTemplateStreak?: boolean }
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
    if (toolId === 'quick_template' && options?.skipQuickTemplateStreak) {
      if (getToolEarnableCharges(tool) === 0) {
        tool.streakProgress = 0;
      }
      continue;
    }
    if (getToolEarnableCharges(tool) > 0) {
      tool.streakProgress += 1;
      if (tool.streakProgress >= tool.streakNeeded) {
        tool.charges += 1;
        tool.streakProgress = 0;
        events.push({ kind: 'tool_earned', toolId });
      }
    } else {
      tool.streakProgress = 0;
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
        if (granted.grantedToolId === null) {
          extraScore += 150;
        }
        events.push({
          kind: 'bounty_completed',
          rewardScore: buff.rewardScore + (granted.grantedToolId === null ? 150 : 0),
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
        'Your pod is heading to the espresso bar. Step out for a quick reset (+8 KPI & Coffee Boost) or keep grinding (+250 pts & +1 Tool Charge)?';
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
        'Optional 45s sprint: complete any 2 tasks for +400 pts, +8 KPI, and +1 Tool Charge (zero penalty if missed).';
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
            rewardKpi: 8,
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
      (task.app === 'chat' && task.kind === 'cross_app') ||
      (task.app === 'calendar' && task.priority === 'vip');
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
    // Mid-shift standing Exec Holds on Analyst+
    if (
      nextState.difficulty !== 'intern' &&
      nextState.calendarEscalationStage < CALENDAR_ESCALATION_THRESHOLDS.length
    ) {
      let stage = nextState.calendarEscalationStage;
      let board = nextState.calendarBoard;
      const pendingCals = nextState.tasks.filter(
        (t): t is CalendarTask => t.app === 'calendar' && t.status === 'pending'
      );
      let boardChanged = false;
      while (
        stage < CALENDAR_ESCALATION_THRESHOLDS.length &&
        nextState.shiftMinutes >= CALENDAR_ESCALATION_THRESHOLDS[stage]!
      ) {
        const holdsToAdd = nextState.difficulty === 'analyst' ? 1 : 2;
        for (let h = 0; h < holdsToAdd; h += 1) {
          if (countOccupiedCells(board) >= 26) {
            break;
          }
          const emptySlots: CellOffset[] = [];
          for (let row = 0; row < CALENDAR_HOURS; row += 1) {
            for (let col = 0; col < CALENDAR_DAYS; col += 1) {
              if (!board[row]?.[col]) {
                emptySlots.push({ col, row });
              }
            }
          }
          const shuffledSlots = shuffleWithRng(emptySlots, rng);
          for (const slot of shuffledSlots) {
            const candidate = cloneCalendarBoard(board);
            const r = candidate[slot.row];
            if (!r) {
              continue;
            }
            r[slot.col] = {
              id: `exec-hold-${stage}-${h}-${slot.col}-${slot.row}`,
              title: 'Exec Hold',
              organizer: 'David Park',
              color: 'slate',
              fixed: true,
              groupId: `exec-hold-${stage}-${h}`,
            };
            const allPlaceable = pendingCals.every((cal) =>
              hasAnyValidPlacement(candidate, cal)
            );
            if (allPlaceable) {
              board = candidate;
              boardChanged = true;
              break;
            }
          }
        }
        stage += 1;
      }
      if (stage !== nextState.calendarEscalationStage || boardChanged) {
        nextState = {
          ...nextState,
          calendarBoard: board,
          calendarEscalationStage: stage,
        };
      }
    }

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
  metrics: MailCompletionMetrics,
  options?: { fromQuickTemplate?: boolean }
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

  const fromQuickTemplate = Boolean(options?.fromQuickTemplate);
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
  const speedBonus = fromQuickTemplate ? 40 : Math.min(80, Math.round(safeWpm * 0.7));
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
      peakWpm: fromQuickTemplate ? state.stats.peakWpm : Math.max(state.stats.peakWpm, safeWpm),
      currentWpmSamples: fromQuickTemplate
        ? state.stats.currentWpmSamples
        : [...state.stats.currentWpmSamples, safeWpm],
    },
  };

  nextState = applyTaskSuccess(
    nextState,
    'mail',
    taskId,
    basePoints + speedBonus + accuracyBonus,
    kpiGain,
    events,
    { skipQuickTemplateStreak: fromQuickTemplate }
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

  const applySheetPenalty = (penalty: number, reason: string): SheetFixResult => {
    if (target.guided) {
      return {
        state,
        accepted: false,
        completed: false,
        reason,
        kpiDelta: 0,
        events: [],
      };
    }
    const nextKpi = clampKpi(state.kpiScore - penalty);
    const kpiDelta = Math.round((nextKpi - state.kpiScore) * 100) / 100;
    const events: SimulationEvent[] = [
      {
        kind: 'audit_mistake',
        taskId,
        app: 'sheets',
        reason,
        kpiDelta,
      },
    ];
    let nextState: SimulationState = {
      ...state,
      kpiScore: nextKpi,
      tasks: state.tasks.map((t) =>
        t.id === taskId && t.app === 'sheets'
          ? { ...t, auditErrors: t.auditErrors + 1 }
          : t
      ),
    };
    nextState = finalizeIfTerminated(
      nextState,
      'Repeated Sheets 365 audit errors dropped shift KPI to zero.',
      events
    );
    return {
      state: nextState,
      accepted: false,
      completed: false,
      reason,
      kpiDelta,
      events,
    };
  };

  if (defectIndex === -1) {
    const healthyPenalty = state.difficulty === 'intern' ? 2 : 3;
    return applySheetPenalty(
      healthyPenalty,
      target.guided
        ? 'Focus on the highlighted defect cell for the Day 1 walkthrough.'
        : `Healthy cell edited — no error in that cell (-${healthyPenalty} KPI).`
    );
  }

  const defect = target.defects[defectIndex]!;
  const isFlagShortcut =
    defect.auditKind === 'flag_anomaly' && String(enteredValue).trim().toUpperCase() === 'FLAG';
  const matchesExpected =
    normalizeComparableValue(enteredValue) === normalizeComparableValue(defect.expectedValue);

  if (!isFlagShortcut && !matchesExpected) {
    const wrongFixPenalty = state.difficulty === 'intern' ? 1.5 : 2.5;
    return applySheetPenalty(
      wrongFixPenalty,
      target.guided
        ? 'Incorrect value — verify the sum and try again.'
        : `#AUDIT_ERR! Submitted fix does not reconcile this cell (-${wrongFixPenalty} KPI).`
    );
  }

  const displayValue = defect.resolvedDisplayValue ?? defect.expectedValue;
  const updatedDefects = target.defects.map((d, idx) =>
    idx === defectIndex ? { ...d, fixed: true, currentValue: displayValue } : d
  );
  const updatedRows = target.rows.map((row, idx) =>
    idx === rowIndex ? { ...row, [colKey]: displayValue } : row
  );
  const updatedCellFormulas = target.cellFormulas ? { ...target.cellFormulas } : undefined;
  if (updatedCellFormulas && defect.auditKind === 'formula_pick') {
    updatedCellFormulas[`${rowIndex}:${colKey}`] = String(defect.expectedValue);
  }
  const allFixed = updatedDefects.every((d) => d.fixed);

  const updatedTask: SheetTask = {
    ...target,
    rows: updatedRows,
    defects: updatedDefects,
    cellFormulas: updatedCellFormulas,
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
    const basePoints = 190 + 55 * Math.max(0, updatedDefects.length - 1);
    const cleanBonusPts = updatedTask.auditErrors === 0 ? 40 : 0;
    const cleanBonusKpi = updatedTask.auditErrors === 0 ? 1 : 0;
    nextState = applyTaskSuccess(
      nextState,
      'sheets',
      taskId,
      basePoints + cleanBonusPts,
      6 + cleanBonusKpi,
      events
    );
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
  _colKey: string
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
  const defect = target.defects.find(
    (d) => !d.fixed && d.auditKind === 'flag_anomaly' && d.rowIndex === rowIndex
  );
  if (defect) {
    return fixSheetCell(state, taskId, defect.rowIndex, defect.colKey, 'FLAG');
  }

  if (target.guided) {
    return {
      state,
      accepted: false,
      completed: false,
      reason: 'No policy anomaly on this row.',
      kpiDelta: 0,
      events: [],
    };
  }

  const penalty = state.difficulty === 'intern' ? 2 : 3;
  const nextKpi = clampKpi(state.kpiScore - penalty);
  const kpiDelta = Math.round((nextKpi - state.kpiScore) * 100) / 100;
  const reason = `False anomaly flag on a compliant row (-${penalty} KPI).`;
  const events: SimulationEvent[] = [
    {
      kind: 'audit_mistake',
      taskId,
      app: 'sheets',
      reason,
      kpiDelta,
    },
  ];
  let nextState: SimulationState = {
    ...state,
    kpiScore: nextKpi,
    tasks: state.tasks.map((t) =>
      t.id === taskId && t.app === 'sheets'
        ? { ...t, auditErrors: t.auditErrors + 1 }
        : t
    ),
  };
  nextState = finalizeIfTerminated(
    nextState,
    'Repeated false anomaly flags dropped shift KPI to zero.',
    events
  );
  return {
    state: nextState,
    accepted: false,
    completed: false,
    reason,
    kpiDelta,
    events,
  };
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

  const effectiveRotation = target.rotationLocked ? target.rotation : (rotation ?? target.rotation);
  const validation = validateCalendarPiecePlacement(
    state.calendarBoard,
    target,
    anchorCol,
    anchorRow,
    effectiveRotation
  );
  if (!validation.valid) {
    const isOnboardingCal =
      state.onboardingStep === 'calendar_intro' && taskId.startsWith('onboard-');
    if (validation.outOfBounds || isOnboardingCal) {
      return {
        state,
        accepted: false,
        reason: validation.reason,
        kpiDelta: 0,
        events: [],
        linesCleared: 0,
        clearedRows: [],
        clearedCols: [],
      };
    }

    const penalty = state.difficulty === 'intern' ? 1.5 : 2.5;
    const nextKpi = clampKpi(state.kpiScore - penalty);
    const kpiDelta = Math.round((nextKpi - state.kpiScore) * 100) / 100;
    const reason = validation.reason ?? 'Invalid meeting slot.';
    const events: SimulationEvent[] = [
      {
        kind: 'calendar_invalid_placement',
        taskId,
        reason,
        kpiDelta,
      },
    ];
    let nextState: SimulationState = {
      ...state,
      kpiScore: nextKpi,
      stats: {
        ...state.stats,
        currentStreak: 0,
      },
    };
    nextState = finalizeIfTerminated(
      nextState,
      'Repeated calendar scheduling conflicts dropped shift KPI to zero.',
      events
    );
    return {
      state: nextState,
      accepted: false,
      reason,
      kpiDelta,
      events,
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
    calendarHoldLocked: false,
    tasks: state.tasks.map((t) =>
      t.id === taskId ? { ...t, rotation: effectiveRotation, status: 'completed' } : t
    ),
    stats: {
      ...state.stats,
      meetingsScheduled: state.stats.meetingsScheduled + 1,
      calendarLinesCleared: state.stats.calendarLinesCleared + linesCleared,
    },
  };

  const baseCalPts = target.priority === 'vip' ? 190 : 140;
  const baseCalKpi = target.priority === 'vip' ? 6.0 : 4.5;
  nextState = applyTaskSuccess(nextState, 'calendar', taskId, baseCalPts, baseCalKpi, events);

  if (linesCleared > 0) {
    let baseLinePoints: number;
    let bonusKpi: number;
    if (linesCleared === 1) {
      if (validation.clearedCols.length === 1) {
        baseLinePoints = 320;
        bonusKpi = 5.5;
      } else {
        baseLinePoints = 180;
        bonusKpi = 3;
      }
    } else if (linesCleared === 2) {
      baseLinePoints = 480;
      bonusKpi = 7;
    } else {
      baseLinePoints = 800;
      bonusKpi = 10;
    }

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

  // Emergency Overbook Purge if ANY pending calendar invite became unplaceable
  const pendingCalendars = nextState.tasks.filter(
    (t): t is CalendarTask => t.app === 'calendar' && t.status === 'pending'
  );
  const archivedCols: number[] = [];
  let purgeBoard = nextState.calendarBoard;
  for (let guard = 0; guard < CALENDAR_DAYS; guard += 1) {
    const blocked = pendingCalendars.filter((cal) => !hasAnyValidPlacement(purgeBoard, cal));
    if (blocked.length === 0) {
      break;
    }
    const archived = pickBestColumnToClear(purgeBoard, blocked);
    if (archived.archivedCol === undefined) {
      break;
    }
    purgeBoard = archived.board;
    archivedCols.push(archived.archivedCol);
  }

  if (archivedCols.length > 0) {
    const isOnboardingCal =
      state.onboardingStep === 'calendar_intro' && taskId.startsWith('onboard-');
    const purgePenalty = isOnboardingCal ? 0 : state.difficulty === 'intern' ? 3 : 6;
    const kpiAfterPurge = clampKpi(nextState.kpiScore - purgePenalty);
    const purgeKpiDelta = Math.round((kpiAfterPurge - nextState.kpiScore) * 100) / 100;
    nextState = {
      ...nextState,
      calendarBoard: purgeBoard,
      kpiScore: kpiAfterPurge,
      stats: {
        ...nextState.stats,
        currentStreak: purgePenalty > 0 ? 0 : nextState.stats.currentStreak,
      },
    };
    events.push({
      kind: 'calendar_overbook_purge',
      archivedCols,
      kpiDelta: purgeKpiDelta,
    });
    nextState = finalizeIfTerminated(
      nextState,
      'Emergency calendar overbook purge exhausted shift KPI.',
      events
    );
  }

  if (
    nextState.phase === 'active' &&
    nextState.onboardingStep === 'calendar_intro' &&
    taskId.startsWith('onboard-')
  ) {
    nextState = advanceOnboardingStep(nextState, events);
  }

  return {
    state: nextState,
    accepted: true,
    events,
    linesCleared,
    clearedRows: validation.clearedRows,
    clearedCols: validation.clearedCols,
    autoArchivedCol: archivedCols[0],
    autoArchivedCols: archivedCols.length > 0 ? archivedCols : undefined,
  };
}

export function rotateCalendarTask(state: SimulationState, taskId: string): SimulationStepResult {
  if (state.phase !== 'active') {
    return { state, events: [] };
  }
  const target = state.tasks.find(
    (t): t is CalendarTask => t.id === taskId && t.app === 'calendar' && t.status === 'pending'
  );
  if (!target || target.rotationLocked) {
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
  if (!target || target.priority === 'vip' || state.calendarHoldLocked) {
    return { state, events: [], heldTaskId: state.heldCalendarTaskId, changed: false };
  }

  return {
    state: {
      ...state,
      heldCalendarTaskId: taskId,
      calendarHoldLocked: true,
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

  const isFollowUpStage = Boolean(target.followUp?.triggered);
  const activeOptions = isFollowUpStage ? target.followUp!.replies : target.replies;
  const option = activeOptions.find((r) => r.id === replyId);
  if (!option) {
    return { state, accepted: false, events: [] };
  }

  // Trigger 2-step pushback if first reply is optimal and followUp is armed
  if (!isFollowUpStage && option.quality === 'optimal' && target.followUp && !target.followUp.triggered) {
    const nextState: SimulationState = {
      ...state,
      tasks: state.tasks.map((t) =>
        t.id === taskId && t.app === 'chat'
          ? {
              ...t,
              resolvedReply: option.text,
              followUpMessage: option.responseText,
              dueAtMin: Math.min(SHIFT_DURATION_MINUTES + 15, t.dueAtMin + 18),
              followUp: t.followUp ? { ...t.followUp, triggered: true } : undefined,
            }
          : t
      ),
    };
    return { state: nextState, accepted: true, quality: 'optimal', events: [] };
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
    const basePoints = 165 + (isFollowUpStage ? 75 : 0);
    nextState = applyTaskSuccess(nextState, 'chat', taskId, basePoints, 5.5, events);
  } else if (option.quality === 'neutral') {
    const multiplier = getActiveScoreMultiplier(nextState.activeBuffs);
    const modifierMultiplier = SHIFT_MODIFIER_CONFIG[nextState.modifier].scoreMultiplier;
    const pts = Math.round(55 * multiplier * modifierMultiplier);
    const nextKpi = clampKpi(nextState.kpiScore + 1);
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
    const blunderPenalty = state.difficulty === 'intern' ? 4 : 6;
    const nextKpi = clampKpi(nextState.kpiScore - blunderPenalty);
    const kpiDelta = Math.round((nextKpi - nextState.kpiScore) * 100) / 100;
    events.push({
      kind: 'task_completed',
      taskId,
      app: 'chat',
      pointsDelta: 0,
      kpiDelta,
    });
    nextState = {
      ...nextState,
      kpiScore: nextKpi,
      stats: {
        ...nextState.stats,
        tasksMissed: nextState.stats.tasksMissed + 1,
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

  const normalizedSubmitted = normalizeComparableValue(submittedValue);
  const acceptedValues = [target.expectedValue, ...(target.acceptedAliases ?? [])];
  const isMatch = acceptedValues.some(
    (expected) => normalizeComparableValue(expected) === normalizedSubmitted
  );

  if (!isMatch) {
    if (target.kind === 'onboarding') {
      return {
        state,
        accepted: false,
        reason: 'Check the verified Q3 APAC Revenue Total in Q3_APAC_Summary.xlsx.',
        kpiDelta: 0,
        events: [],
      };
    }

    const isStale =
      typeof target.staleExpectedValue === 'string' &&
      normalizeComparableValue(target.staleExpectedValue) === normalizedSubmitted;
    const penalty = state.difficulty === 'intern' ? 1.5 : 3;
    const nextKpi = clampKpi(state.kpiScore - penalty);
    const kpiDelta = Math.round((nextKpi - state.kpiScore) * 100) / 100;
    const reason = isStale
      ? `That is the unaudited/stale figure — audit the sheet defect first (-${penalty} KPI).`
      : `Submitted figure does not match Sheets 365 (-${penalty} KPI).`;
    const events: SimulationEvent[] = [
      {
        kind: 'audit_mistake',
        taskId,
        app: 'chat',
        reason,
        kpiDelta,
      },
    ];
    let nextState: SimulationState = {
      ...state,
      kpiScore: nextKpi,
      tasks: state.tasks.map((t) =>
        t.id === taskId && t.app === 'chat'
          ? { ...t, wrongAttempts: (t.wrongAttempts ?? 0) + 1 }
          : t
      ),
    };
    nextState = finalizeIfTerminated(
      nextState,
      'Repeated inaccurate WorkChat figures dropped shift KPI to zero.',
      events
    );
    return {
      state: nextState,
      accepted: false,
      reason,
      kpiDelta,
      events,
    };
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

  const firstTry = (target.wrongAttempts ?? 0) === 0;
  const bonusPts = firstTry ? 40 : 0;
  const bonusKpi = firstTry ? 1 : 0;
  nextState = applyTaskSuccess(
    nextState,
    'chat',
    taskId,
    210 + bonusPts,
    6.5 + bonusKpi,
    events
  );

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

  const elementIndex = target.elements.findIndex((el) => el.id === elementId);
  if (elementIndex === -1) {
    return {
      state,
      events: [],
      accepted: false,
      completed: false,
      reason: 'Slide element not found.',
    };
  }

  const element = target.elements[elementIndex]!;
  const isActiveDefect = element.interactive && !element.resolved;
  const isOnboarding = Boolean(target.isOnboarding);
  const vpPenalty = state.difficulty === 'vp' ? 4 : 3;
  const snapTolerance = SLIDE_SNAP_TOLERANCE_BY_DIFFICULTY[state.difficulty];

  const applySlideMistake = (
    penalty: number,
    resetStreak: boolean,
    reason: string
  ): SlideFixResult => {
    if (isOnboarding) {
      return {
        state,
        events: [],
        accepted: false,
        completed: false,
        reason,
        kpiDelta: 0,
        mistakePenalty: false,
      };
    }
    const nextKpi = clampKpi(state.kpiScore - penalty);
    const kpiDelta = Math.round((nextKpi - state.kpiScore) * 100) / 100;
    const events: SimulationEvent[] = [
      {
        kind: 'audit_mistake',
        taskId,
        app: 'slides',
        reason,
        kpiDelta,
      },
    ];
    let nextState: SimulationState = {
      ...state,
      kpiScore: nextKpi,
      tasks: state.tasks.map((t) =>
        t.id === taskId && t.app === 'slides' ? { ...t, mistakes: t.mistakes + 1 } : t
      ),
      stats: {
        ...state.stats,
        currentStreak: resetStreak ? 0 : state.stats.currentStreak,
      },
    };
    nextState = finalizeIfTerminated(
      nextState,
      'Repeated Slides 365 QA mistakes dropped shift KPI to zero.',
      events
    );
    return {
      state: nextState,
      events,
      accepted: false,
      completed: false,
      reason,
      kpiDelta,
      mistakePenalty: true,
    };
  };

  let resolvedElement = element;

  if (payload.kind === 'align') {
    if (!Number.isFinite(payload.x) || !Number.isFinite(payload.y)) {
      return {
        state,
        events: [],
        accepted: false,
        completed: false,
        reason: 'Invalid slide coordinates.',
      };
    }

    if (!isActiveDefect || element.issueKind !== 'align_element') {
      const movedDist = Math.hypot(payload.x - element.x, payload.y - element.y);
      if (movedDist >= 18) {
        return applySlideMistake(
          2,
          true,
          'Dragged an already-aligned element off-grid (-2 KPI).'
        );
      }
      return {
        state,
        events: [],
        accepted: false,
        completed: false,
        kpiDelta: 0,
      };
    }

    if (typeof element.targetX !== 'number' || typeof element.targetY !== 'number') {
      return {
        state,
        events: [],
        accepted: false,
        completed: false,
        reason: 'Align closer to the sibling Smart Guides.',
      };
    }

    const dxTarget = Math.abs(payload.x - element.targetX);
    const dyTarget = Math.abs(payload.y - element.targetY);
    if (dxTarget <= snapTolerance && dyTarget <= snapTolerance) {
      resolvedElement = {
        ...element,
        x: element.targetX,
        y: element.targetY,
        resolved: true,
      };
    } else {
      const movedFromStart = Math.hypot(payload.x - element.x, payload.y - element.y);
      const outsideBy = Math.max(dxTarget - snapTolerance, dyTarget - snapTolerance);
      if (movedFromStart >= 12 && outsideBy >= 12) {
        const alignPenalty = state.difficulty === 'vp' ? 2 : 1.5;
        return applySlideMistake(
          alignPenalty,
          false,
          `Misaligned drop — snap cleanly to the Smart Guides (-${alignPenalty} KPI).`
        );
      }
      return {
        state,
        events: [],
        accepted: false,
        completed: false,
        reason: 'Align closer to the sibling Smart Guides.',
        kpiDelta: 0,
      };
    }
  } else if (payload.kind === 'insert_chart') {
    if (!isActiveDefect || element.issueKind !== 'insert_chart' || !element.chartOptions) {
      if (payload.optionId === 'keep_current') {
        return { state, events: [], accepted: false, completed: false, kpiDelta: 0 };
      }
      return applySlideMistake(
        vpPenalty,
        true,
        `Replaced a chart that already matched the slide data (-${vpPenalty} KPI).`
      );
    }

    const option = element.chartOptions.find((opt) => opt.id === payload.optionId);
    if (!option || !option.correct) {
      const detail = option?.mismatchReason
        ? `Wrong chart: ${option.mismatchReason} (-${vpPenalty} KPI).`
        : `That chart contradicts the slide KPIs & Speaker Notes (-${vpPenalty} KPI).`;
      return applySlideMistake(vpPenalty, true, detail);
    }

    resolvedElement = {
      ...element,
      kind: 'chart',
      label: option.label,
      bodyText: option.subtitle,
      chartVisual: option.visual,
      resolved: true,
    };
  } else if (payload.kind === 'flag_word') {
    const clickedToken = normalizeWordToken(payload.word);
    const expectedTypo = element.typoWord ? normalizeWordToken(element.typoWord) : '';
    if (
      isActiveDefect &&
      element.issueKind === 'fix_typo' &&
      expectedTypo.length > 0 &&
      clickedToken === expectedTypo
    ) {
      return {
        state,
        events: [],
        accepted: true,
        completed: false,
      };
    }
    return applySlideMistake(
      2,
      true,
      'False typo flag — that word is spelled correctly (-2 KPI).'
    );
  } else if (payload.kind === 'fix_typo') {
    if (
      !isActiveDefect ||
      element.issueKind !== 'fix_typo' ||
      typeof element.correctWord !== 'string' ||
      typeof element.typoWord !== 'string'
    ) {
      return applySlideMistake(
        vpPenalty,
        true,
        `No spelling error on that element (-${vpPenalty} KPI).`
      );
    }
    const normalizedInput = payload.text.trim().toLowerCase();
    const normalizedExpected = element.correctWord.trim().toLowerCase();
    if (normalizedInput !== normalizedExpected) {
      return applySlideMistake(
        vpPenalty,
        true,
        `Incorrect spelling correction (-${vpPenalty} KPI).`
      );
    }
    resolvedElement = {
      ...element,
      bodyText: element.cleanBodyText ?? element.bodyText.replace(element.typoWord, element.correctWord),
      resolved: true,
    };
  } else {
    // payload.kind === 'fix_data'
    if (
      !isActiveDefect ||
      element.issueKind !== 'fix_data' ||
      typeof element.expectedValue !== 'string'
    ) {
      return applySlideMistake(
        vpPenalty,
        true,
        `That KPI value already matches the Speaker Notes (-${vpPenalty} KPI).`
      );
    }
    if (!matchesSlideDataValue(payload.value, element.expectedValue)) {
      return applySlideMistake(
        vpPenalty,
        true,
        `Updated value does not match Speaker Notes (-${vpPenalty} KPI).`
      );
    }
    resolvedElement = {
      ...element,
      bodyText: element.cleanBodyText ?? element.expectedValue,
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
    const issueCount = Math.max(1, target.totalIssues);
    const basePoints = issueCount >= 3 ? 210 : issueCount === 2 ? 160 : 140;
    const baseKpi = issueCount >= 3 ? 6.5 : 5.5;
    const cleanQa = target.mistakes === 0;
    const cleanPts = cleanQa ? 45 : 0;
    const cleanKpi = cleanQa ? 1 : 0;
    nextState = applyTaskSuccess(
      nextState,
      'slides',
      taskId,
      basePoints + cleanPts,
      baseKpi + cleanKpi,
      events
    );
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
  if (tool.runCap !== null && tool.usesThisRun >= tool.runCap) {
    return {
      state,
      activated: false,
      reason: `Quick Template shift limit reached (${tool.runCap}/${tool.runCap} used).`,
      events: [],
    };
  }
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
            usesThisRun: tool.usesThisRun + 1,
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
  const nextQuickTool: ToolState = {
    ...tool,
    charges: tool.charges - 1,
    usesThisRun: tool.usesThisRun + 1,
    cooldownRemainingSec: QUICK_TEMPLATE_COOLDOWN_SEC,
  };
  if (getToolEarnableCharges(nextQuickTool) === 0) {
    nextQuickTool.streakProgress = 0;
  }

  const stateWithSpentCharge: SimulationState = {
    ...state,
    tools: {
      ...state.tools,
      quick_template: nextQuickTool,
    },
  };

  const completed = completeMailTask(
    stateWithSpentCharge,
    mostUrgent.id,
    {
      wpm: 80,
      charsTyped: mostUrgent.replyTemplate.length,
      typos: 0,
    },
    { fromQuickTemplate: true }
  );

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
      const nextKpi = clampKpi(state.kpiScore + 8);
      const kpiDelta = Math.round((nextKpi - state.kpiScore) * 100) / 100;
      const filteredBuffs = state.activeBuffs.filter((b) => b.kind !== 'coffee_boost');
      const summary = 'Coffee Boost active! +8 KPI, 15s spawn pause, and 1.5x score for 45s.';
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
      const dndTool = state.tools.dnd;
      let nextTools = state.tools;
      let pointsDelta = 250;
      let summary = 'Kept grinding! +250 pts and +1 Quick Template charge.';

      if (getToolEarnableCharges(quickTool) > 0) {
        const updatedQuick: ToolState = {
          ...quickTool,
          charges: quickTool.charges + 1,
        };
        if (getToolEarnableCharges(updatedQuick) === 0) {
          updatedQuick.streakProgress = 0;
        }
        nextTools = { ...state.tools, quick_template: updatedQuick };
      } else if (getToolEarnableCharges(dndTool) > 0) {
        const updatedDnd: ToolState = {
          ...dndTool,
          charges: dndTool.charges + 1,
        };
        if (getToolEarnableCharges(updatedDnd) === 0) {
          updatedDnd.streakProgress = 0;
        }
        nextTools = { ...state.tools, dnd: updatedDnd };
        summary = 'Template shift cap reached — granted +250 pts and +1 Do Not Disturb charge instead.';
      } else {
        pointsDelta = 350;
        summary = 'Template shift cap reached — granted +350 pts bonus instead.';
      }

      events.push({
        kind: 'surprise_resolved',
        surpriseKind: 'coffee_run',
        choiceId,
        summary,
        pointsDelta,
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
          tools: nextTools,
          stats: {
            ...state.stats,
            score: state.stats.score + pointsDelta,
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
