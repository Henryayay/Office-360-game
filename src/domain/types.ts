export type ShiftPhase = 'lockscreen' | 'active' | 'fired' | 'clocked_out';

export type DifficultyId = 'intern' | 'analyst' | 'manager' | 'vp';

export type ComplexityTier = 1 | 2 | 3;

export interface DifficultyConfig {
  id: DifficultyId;
  displayTitle: string;
  subtitle: string;
  shiftRealSeconds: number;
  baseSpawnIntervalSec: number;
  backlogThreshold: number;
  kpiDrainPerOverflowTaskPerSec: number;
  slaMultiplier: number;
  quickTemplateRunCap: number;
  hasOnboarding: boolean;
  hazardChancePerMinute: number;
}

export const INITIAL_KPI_SCORE = 85;

export const DIFFICULTY_ORDER: readonly DifficultyId[] = [
  'intern',
  'analyst',
  'manager',
  'vp',
];

export const DIFFICULTY_CONFIG: Record<DifficultyId, DifficultyConfig> = {
  intern: {
    id: 'intern',
    displayTitle: 'Summer Intern',
    subtitle: 'Guided Day 1 onboarding, relaxed pacing, generous deadlines',
    shiftRealSeconds: 720,
    baseSpawnIntervalSec: 28,
    backlogThreshold: 6,
    kpiDrainPerOverflowTaskPerSec: 0.25,
    slaMultiplier: 1.6,
    quickTemplateRunCap: 3,
    hasOnboarding: true,
    hazardChancePerMinute: 0.04,
  },
  analyst: {
    id: 'analyst',
    displayTitle: 'Operations Analyst',
    subtitle: 'Balanced 9-to-5 workload with steady cross-app requests',
    shiftRealSeconds: 760,
    baseSpawnIntervalSec: 22,
    backlogThreshold: 5,
    kpiDrainPerOverflowTaskPerSec: 0.38,
    slaMultiplier: 1.25,
    quickTemplateRunCap: 3,
    hasOnboarding: false,
    hazardChancePerMinute: 0.06,
  },
  manager: {
    id: 'manager',
    displayTitle: 'Senior Manager',
    subtitle: 'Brisk inbox volume, tighter SLAs, active executive escalations',
    shiftRealSeconds: 780,
    baseSpawnIntervalSec: 17,
    backlogThreshold: 5,
    kpiDrainPerOverflowTaskPerSec: 0.55,
    slaMultiplier: 1.05,
    quickTemplateRunCap: 2,
    hasOnboarding: false,
    hazardChancePerMinute: 0.09,
  },
  vp: {
    id: 'vp',
    displayTitle: 'VP of Operations',
    subtitle: 'High-tempo executive shift with lean backlog tolerance',
    shiftRealSeconds: 800,
    baseSpawnIntervalSec: 13.5,
    backlogThreshold: 4,
    kpiDrainPerOverflowTaskPerSec: 0.78,
    slaMultiplier: 0.9,
    quickTemplateRunCap: 1,
    hasOnboarding: false,
    hazardChancePerMinute: 0.12,
  },
};

export type AppId =
  | 'mail'
  | 'sheets'
  | 'calendar'
  | 'chat'
  | 'slides'
  | 'notepad'
  | 'workhub';

export type TaskAppId = 'mail' | 'sheets' | 'calendar' | 'chat' | 'slides';

export interface AppMeta {
  id: AppId;
  title: string;
  shortLabel: string;
  shortcutKey: '1' | '2' | '3' | '4' | '5' | '6' | '7';
  accentColor: string;
  defaultSize: { width: number; height: number };
  defaultPos: { x: number; y: number };
}

export const APP_ORDER: readonly AppId[] = [
  'mail',
  'sheets',
  'calendar',
  'chat',
  'slides',
  'notepad',
  'workhub',
];

export const APP_REGISTRY: Record<AppId, AppMeta> = {
  mail: {
    id: 'mail',
    title: 'Mail 365',
    shortLabel: 'Mail',
    shortcutKey: '1',
    accentColor: '#0078D4',
    defaultSize: { width: 840, height: 560 },
    defaultPos: { x: 96, y: 34 },
  },
  sheets: {
    id: 'sheets',
    title: 'Sheets 365',
    shortLabel: 'Sheets',
    shortcutKey: '2',
    accentColor: '#107C41',
    defaultSize: { width: 860, height: 550 },
    defaultPos: { x: 112, y: 58 },
  },
  calendar: {
    id: 'calendar',
    title: 'Calendar',
    shortLabel: 'Calendar',
    shortcutKey: '3',
    accentColor: '#038387',
    defaultSize: { width: 880, height: 580 },
    defaultPos: { x: 132, y: 32 },
  },
  chat: {
    id: 'chat',
    title: 'WorkChat',
    shortLabel: 'Chat',
    shortcutKey: '4',
    accentColor: '#6264A7',
    defaultSize: { width: 760, height: 520 },
    defaultPos: { x: 224, y: 76 },
  },
  slides: {
    id: 'slides',
    title: 'Slides 365',
    shortLabel: 'Slides',
    shortcutKey: '5',
    accentColor: '#B7472A',
    defaultSize: { width: 880, height: 560 },
    defaultPos: { x: 148, y: 44 },
  },
  notepad: {
    id: 'notepad',
    title: 'Notepad',
    shortLabel: 'Notepad',
    shortcutKey: '6',
    accentColor: '#4B5563',
    defaultSize: { width: 470, height: 440 },
    defaultPos: { x: 770, y: 48 },
  },
  workhub: {
    id: 'workhub',
    title: 'WorkHub KPI',
    shortLabel: 'WorkHub',
    shortcutKey: '7',
    accentColor: '#C43E1C',
    defaultSize: { width: 740, height: 560 },
    defaultPos: { x: 230, y: 48 },
  },
};

export type ShiftModifierId =
  | 'standard'
  | 'pitch_crunch'
  | 'security_audit'
  | 'calendar_blitz';

export const SHIFT_MODIFIER_ORDER: readonly ShiftModifierId[] = [
  'standard',
  'pitch_crunch',
  'security_audit',
  'calendar_blitz',
];

export interface ShiftModifierConfig {
  id: ShiftModifierId;
  label: string;
  shortLabel: string;
  subtitle: string;
  badgeColor: string;
  scoreMultiplier: number;
  spawnWeights: Record<TaskAppId, number>;
  phishingChanceBonus: number;
}

export const SHIFT_MODIFIER_CONFIG: Record<ShiftModifierId, ShiftModifierConfig> = {
  standard: {
    id: 'standard',
    label: 'Standard Shift',
    shortLabel: 'Standard',
    subtitle: 'Balanced 9-to-5 workload across Mail, Sheets, Calendar, Chat, and Slides.',
    badgeColor: '#0078D4',
    scoreMultiplier: 1.0,
    spawnWeights: {
      mail: 0.25,
      sheets: 0.2,
      calendar: 0.2,
      chat: 0.17,
      slides: 0.18,
    },
    phishingChanceBonus: 0,
  },
  pitch_crunch: {
    id: 'pitch_crunch',
    label: 'Pitch Deck Crunch',
    shortLabel: 'Pitch Crunch',
    subtitle: 'Heavy executive slide deck surge with a 1.15x shift score multiplier.',
    badgeColor: '#B7472A',
    scoreMultiplier: 1.15,
    spawnWeights: {
      slides: 0.42,
      mail: 0.18,
      sheets: 0.16,
      calendar: 0.12,
      chat: 0.12,
    },
    phishingChanceBonus: 0,
  },
  security_audit: {
    id: 'security_audit',
    label: 'InfoSec Phishing Drill',
    shortLabel: 'Security Audit',
    subtitle: 'Elevated InfoSec phishing traps in Mail 365 with a 1.20x score multiplier.',
    badgeColor: '#A4262C',
    scoreMultiplier: 1.2,
    spawnWeights: {
      mail: 0.4,
      sheets: 0.16,
      calendar: 0.14,
      chat: 0.16,
      slides: 0.14,
    },
    phishingChanceBonus: 0.22,
  },
  calendar_blitz: {
    id: 'calendar_blitz',
    label: 'Calendar Blitz',
    shortLabel: 'Calendar Blitz',
    subtitle: 'Heavy 5x8 Work-Week Tetris scheduling surge with a 1.15x score multiplier.',
    badgeColor: '#038387',
    scoreMultiplier: 1.15,
    spawnWeights: {
      calendar: 0.42,
      mail: 0.18,
      sheets: 0.14,
      chat: 0.14,
      slides: 0.12,
    },
    phishingChanceBonus: 0,
  },
};

export type KpiTierId = 'exceeds' | 'on_track' | 'at_risk' | 'pip' | 'terminated';

export interface KpiTierConfig {
  id: KpiTierId;
  minScore: number;
  label: string;
  badgeColor: string;
  description: string;
}

export const KPI_TIERS: readonly KpiTierConfig[] = [
  {
    id: 'exceeds',
    minScore: 85,
    label: 'Exceeds Expectations',
    badgeColor: '#107C41',
    description: 'Strong execution across inbox, audits, and cross-team requests.',
  },
  {
    id: 'on_track',
    minScore: 65,
    label: 'On Track',
    badgeColor: '#0078D4',
    description: 'Meeting shift SLA targets with manageable queue depth.',
  },
  {
    id: 'at_risk',
    minScore: 40,
    label: 'At Risk',
    badgeColor: '#D83B01',
    description: 'Backlog pressure is building. Prioritize overdue deliverables.',
  },
  {
    id: 'pip',
    minScore: 1,
    label: 'PIP Warning',
    badgeColor: '#A4262C',
    description: 'Immediate HR review triggered. Clear urgent items now.',
  },
  {
    id: 'terminated',
    minScore: 0,
    label: 'Terminated',
    badgeColor: '#750B1C',
    description: 'Shift KPI dropped to zero. Badge access revoked.',
  },
];

export type WorkdayPeriodId =
  | 'morning_warmup'
  | 'standup_ramp'
  | 'pre_lunch_rush'
  | 'lunch_lull'
  | 'afternoon_dump'
  | 'client_fire_drill'
  | 'eod_climax';

export interface WorkdayPeriodConfig {
  id: WorkdayPeriodId;
  startMin: number;
  endMin: number;
  spawnRateMultiplier: number;
  label: string;
}

export const SHIFT_START_HOUR = 9;
export const SHIFT_DURATION_MINUTES = 480;

export const CALENDAR_DAYS = 5;
export const CALENDAR_HOURS = 8;
export const CALENDAR_DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as const;

export function formatHourRow(row: number): string {
  const clamped = Math.max(0, Math.min(CALENDAR_HOURS, Math.floor(row)));
  const hour24 = SHIFT_START_HOUR + clamped;
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:00 ${suffix}`;
}

export type PolyominoShapeId =
  | 'D2'
  | 'I3'
  | 'I4'
  | 'O'
  | 'L'
  | 'J'
  | 'T'
  | 'S'
  | 'Z'
  | 'P5'
  | 'U5'
  | 'W5';

export type CalendarBufferMode = 'fixed' | 'any';

export type CalendarRotation = 0 | 1 | 2 | 3;

export interface CellOffset {
  col: number;
  row: number;
}

export const POLYOMINO_SHAPES: Record<PolyominoShapeId, readonly CellOffset[]> = {
  D2: [
    { col: 0, row: 0 },
    { col: 0, row: 1 },
  ],
  I3: [
    { col: 0, row: 0 },
    { col: 0, row: 1 },
    { col: 0, row: 2 },
  ],
  I4: [
    { col: 0, row: 0 },
    { col: 0, row: 1 },
    { col: 0, row: 2 },
    { col: 0, row: 3 },
  ],
  O: [
    { col: 0, row: 0 },
    { col: 1, row: 0 },
    { col: 0, row: 1 },
    { col: 1, row: 1 },
  ],
  L: [
    { col: 0, row: 0 },
    { col: 0, row: 1 },
    { col: 0, row: 2 },
    { col: 1, row: 2 },
  ],
  J: [
    { col: 1, row: 0 },
    { col: 1, row: 1 },
    { col: 1, row: 2 },
    { col: 0, row: 2 },
  ],
  T: [
    { col: 0, row: 0 },
    { col: 1, row: 0 },
    { col: 2, row: 0 },
    { col: 1, row: 1 },
  ],
  S: [
    { col: 1, row: 0 },
    { col: 2, row: 0 },
    { col: 0, row: 1 },
    { col: 1, row: 1 },
  ],
  Z: [
    { col: 0, row: 0 },
    { col: 1, row: 0 },
    { col: 1, row: 1 },
    { col: 2, row: 1 },
  ],
  P5: [
    { col: 0, row: 0 },
    { col: 1, row: 0 },
    { col: 0, row: 1 },
    { col: 1, row: 1 },
    { col: 0, row: 2 },
  ],
  U5: [
    { col: 0, row: 0 },
    { col: 2, row: 0 },
    { col: 0, row: 1 },
    { col: 1, row: 1 },
    { col: 2, row: 1 },
  ],
  W5: [
    { col: 0, row: 0 },
    { col: 0, row: 1 },
    { col: 1, row: 1 },
    { col: 1, row: 2 },
    { col: 2, row: 2 },
  ],
};

export function rotateShapeCells(
  cells: readonly CellOffset[],
  rotation: CalendarRotation
): CellOffset[] {
  const turns = ((rotation % 4) + 4) % 4;
  let current = cells.map((cell) => ({ col: cell.col, row: cell.row }));
  for (let i = 0; i < turns; i += 1) {
    current = current.map((cell) => ({ col: -cell.row, row: cell.col }));
  }
  let minCol = Infinity;
  let minRow = Infinity;
  for (const cell of current) {
    if (cell.col < minCol) {
      minCol = cell.col;
    }
    if (cell.row < minRow) {
      minRow = cell.row;
    }
  }
  const normalized = current.map((cell) => ({
    col: cell.col - minCol,
    row: cell.row - minRow,
  }));
  normalized.sort((a, b) => (a.row !== b.row ? a.row - b.row : a.col - b.col));
  return normalized;
}

export type CalendarBlockColor =
  | 'blue'
  | 'teal'
  | 'indigo'
  | 'amber'
  | 'emerald'
  | 'slate'
  | 'rose';

export interface CalendarBoardCellData {
  id: string;
  title: string;
  organizer: string;
  color: CalendarBlockColor;
  fixed: boolean;
  groupId: string;
}

export type CalendarBoardCell = CalendarBoardCellData | null;

export const WORKDAY_SCHEDULE: readonly WorkdayPeriodConfig[] = [
  {
    id: 'morning_warmup',
    startMin: 0,
    endMin: 45,
    spawnRateMultiplier: 0.75,
    label: 'Morning Warm-Up',
  },
  {
    id: 'standup_ramp',
    startMin: 45,
    endMin: 105,
    spawnRateMultiplier: 1.0,
    label: 'Standup Ramp',
  },
  {
    id: 'pre_lunch_rush',
    startMin: 105,
    endMin: 180,
    spawnRateMultiplier: 1.25,
    label: 'Pre-Lunch Rush',
  },
  {
    id: 'lunch_lull',
    startMin: 180,
    endMin: 240,
    spawnRateMultiplier: 0.7,
    label: 'Lunch Lull',
  },
  {
    id: 'afternoon_dump',
    startMin: 240,
    endMin: 330,
    spawnRateMultiplier: 1.2,
    label: 'Afternoon Dump',
  },
  {
    id: 'client_fire_drill',
    startMin: 330,
    endMin: 420,
    spawnRateMultiplier: 1.4,
    label: 'Client Fire Drill',
  },
  {
    id: 'eod_climax',
    startMin: 420,
    endMin: 480,
    spawnRateMultiplier: 1.55,
    label: 'EOD Climax',
  },
];

export type TaskStatus = 'pending' | 'completed' | 'missed';

export type MailKind = 'quick' | 'standard' | 'phishing';

export interface MailTask {
  id: string;
  app: 'mail';
  mailKind: MailKind;
  from: string;
  fromRole: string;
  senderDomain: string;
  subject: string;
  incomingBody: string;
  replyTemplate: string;
  phishingClues?: string[];
  importance: 'normal' | 'high';
  createdAtMin: number;
  dueAtMin: number;
  status: TaskStatus;
  crossAppHint?: string;
  requiredCopyValue?: string;
}

export interface SheetColumn {
  key: string;
  label: string;
  align?: 'left' | 'right';
}

export type SheetAuditKind = 'value_fix' | 'formula_pick' | 'flag_anomaly';

export interface SheetDefect {
  rowIndex: number;
  colKey: string;
  auditKind: SheetAuditKind;
  currentValue: string | number;
  expectedValue: string | number;
  formulaChoices?: string[];
  resolvedDisplayValue?: string | number;
  formulaHint: string;
  issueLabel: string;
  brokenFormulaDisplay?: string;
  policyRule?: string;
  fixed: boolean;
}

export interface SheetReferenceKey {
  label: string;
  cellRef: string;
  value: string;
}

export interface SheetCrossAppQuery {
  id: string;
  label: string;
  expectedValue: string;
  acceptedAliases?: string[];
  staleValue?: string;
  linkedDefectIndex?: number;
  minDifficulty?: DifficultyId;
}

export interface SheetTask {
  id: string;
  app: 'sheets';
  fileName: string;
  sheetTab: string;
  title: string;
  auditBrief: string;
  guided?: boolean;
  auditErrors: number;
  columns: SheetColumn[];
  rows: Record<string, string | number>[];
  defects: SheetDefect[];
  referenceKey?: SheetReferenceKey;
  crossAppQueries?: SheetCrossAppQuery[];
  cellFormulas?: Record<string, string>;
  createdAtMin: number;
  dueAtMin: number;
  status: TaskStatus;
}

export interface CalendarTask {
  id: string;
  app: 'calendar';
  organizer: string;
  title: string;
  shapeId: PolyominoShapeId;
  color: CalendarBlockColor;
  rotation: CalendarRotation;
  constraintLabel: string;
  allowedDays?: number[];
  allowedHours?: number[];
  priority?: 'normal' | 'vip';
  rotationLocked?: boolean;
  bufferMode?: CalendarBufferMode;
  conflictOrganizer?: string;
  constraintChips?: string[];
  tier?: ComplexityTier;
  createdAtMin: number;
  dueAtMin: number;
  status: TaskStatus;
  holdBonusUsed?: boolean;
}

export type ChatReplyQuality = 'optimal' | 'neutral' | 'blunder';

export interface ChatReplyOption {
  id: string;
  text: string;
  quality: ChatReplyQuality;
  responseText: string;
}

export interface ChatFollowUp {
  message: string;
  replies: ChatReplyOption[];
  triggered?: boolean;
}

export interface ChatTask {
  id: string;
  app: 'chat';
  sender: string;
  senderRole: string;
  channelLabel?: string;
  kind: 'triage' | 'cross_app' | 'onboarding';
  message: string;
  replies?: ChatReplyOption[];
  expectedValue?: string;
  acceptedAliases?: string[];
  staleExpectedValue?: string;
  wrongAttempts?: number;
  sourceSheetName?: string;
  sourceMetricLabel?: string;
  followUp?: ChatFollowUp;
  createdAtMin: number;
  dueAtMin: number;
  status: TaskStatus;
  resolvedReply?: string;
  followUpMessage?: string;
}

export const SLIDE_CANVAS_WIDTH = 640;
export const SLIDE_CANVAS_HEIGHT = 360;
export const SLIDE_SNAP_TOLERANCE_PX = 10;

export const SLIDE_SNAP_TOLERANCE_BY_DIFFICULTY: Record<DifficultyId, number> = {
  intern: 12,
  analyst: 10,
  manager: 10,
  vp: 8,
};

export type SlideIssueKind = 'align_element' | 'insert_chart' | 'fix_typo' | 'fix_data';

export type SlideChartVisual = 'bar_growth' | 'line_margin' | 'pie_mix' | 'bar_cost';

export interface SlideChartOption {
  id: string;
  label: string;
  subtitle: string;
  visual: SlideChartVisual;
  correct: boolean;
  mismatchReason?: string;
}

export interface SlideElement {
  id: string;
  kind: 'headline' | 'kpi_card' | 'chart' | 'placeholder';
  label: string;
  bodyText: string;
  accentColor?: string;
  chartVisual?: SlideChartVisual;
  x: number;
  y: number;
  width: number;
  height: number;
  interactive: boolean;
  issueKind?: SlideIssueKind;
  defectTier?: ComplexityTier;
  cleanBodyText?: string;
  expectedValue?: string;
  wrongChartLabel?: string;
  wrongChartSubtitle?: string;
  wrongChartVisual?: SlideChartVisual;
  targetX?: number;
  targetY?: number;
  typoWord?: string;
  correctWord?: string;
  typoSuggestions?: readonly string[];
  chartOptions?: readonly SlideChartOption[];
  resolved: boolean;
}

export interface SlideTask {
  id: string;
  app: 'slides';
  deckName: string;
  slideNumber: number;
  slideTitle: string;
  presenter: string;
  presenterNotes: string;
  issueKind: SlideIssueKind;
  instruction: string;
  elements: SlideElement[];
  totalIssues: number;
  mistakes: number;
  isOnboarding?: boolean;
  createdAtMin: number;
  dueAtMin: number;
  status: TaskStatus;
}

export type SlideFixPayload =
  | { kind: 'align'; x: number; y: number }
  | { kind: 'insert_chart'; optionId: string }
  | { kind: 'fix_typo'; text: string }
  | { kind: 'fix_data'; value: string }
  | { kind: 'flag_word'; word: string };

export type OfficeTask = MailTask | SheetTask | CalendarTask | ChatTask | SlideTask;

export type ToolId = 'dnd' | 'quick_template';

export interface ToolState {
  charges: number;
  maxCharges: number;
  runCap: number | null;
  usesThisRun: number;
  activeRemainingSec: number;
  cooldownRemainingSec: number;
  streakProgress: number;
  streakNeeded: number;
}

export type HazardState =
  | { kind: 'none' }
  | { kind: 'windows_update'; secondsLeft: number; postponedCount: number };

export type ActiveBuff =
  | {
      kind: 'coffee_boost';
      remainingSec: number;
      scoreMultiplier: number;
      spawnPauseRemainingSec?: number;
    }
  | {
      kind: 'all_hands_breather';
      remainingSec: number;
      scoreMultiplier: number;
    }
  | {
      kind: 'spot_check_bounty';
      remainingSec: number;
      targetCount: number;
      completedCount: number;
      rewardScore: number;
      rewardKpi: number;
    };

export type SurpriseEventKind =
  | 'coffee_run'
  | 'intern_relief'
  | 'vpn_reconnect'
  | 'all_hands_breather'
  | 'spot_check_bounty';

export type SurprisePromptState =
  | { kind: 'none' }
  | { kind: 'coffee_run'; title: string; body: string; secondsLeft: number }
  | { kind: 'intern_relief'; title: string; body: string; secondsLeft: number }
  | { kind: 'vpn_reconnect'; title: string; body: string; secondsLeft: number };

export interface ScheduledSurprise {
  id: string;
  kind: SurpriseEventKind;
  triggerAtMin: number;
  triggered: boolean;
}

export type OnboardingStepId =
  | 'mail_intro'
  | 'sheets_intro'
  | 'calendar_intro'
  | 'chat_intro'
  | 'slides_intro'
  | 'done';

export interface ShiftStats {
  tasksCompleted: number;
  tasksMissed: number;
  emailsSent: number;
  totalCharsTyped: number;
  totalTypos: number;
  peakWpm: number;
  currentWpmSamples: number[];
  sheetsAudited: number;
  meetingsScheduled: number;
  calendarLinesCleared: number;
  chatsResolved: number;
  crossAppResolved: number;
  slidesPolished: number;
  phishingCaught: number;
  surprisesCompleted: number;
  currentStreak: number;
  bestStreak: number;
  score: number;
  hazardsPostponed: number;
}

export interface ToastNotice {
  id: string;
  app: AppId | 'system';
  title: string;
  body: string;
  createdAtMs: number;
  urgency: 'normal' | 'high';
}

export type ShiftGrade = 'S' | 'A' | 'B' | 'C' | 'D';

export interface LeaderboardEntry {
  id: string;
  difficulty: DifficultyId;
  modifier?: ShiftModifierId;
  dateIso: string;
  score: number;
  grade: ShiftGrade;
  avgWpm: number;
  accuracyPct: number;
  tasksCompleted: number;
  survived: boolean;
}

export type SimulationEvent =
  | {
      kind: 'task_spawned';
      taskId: string;
      app: TaskAppId;
      title: string;
      body: string;
      urgency: 'normal' | 'high';
    }
  | {
      kind: 'task_completed';
      taskId: string;
      app: TaskAppId;
      pointsDelta: number;
      kpiDelta: number;
    }
  | {
      kind: 'task_missed';
      taskId: string;
      app: TaskAppId;
      title: string;
      kpiDelta: number;
    }
  | {
      kind: 'calendar_lines_cleared';
      taskId: string;
      linesCleared: number;
      clearedRows: number[];
      clearedCols: number[];
      bonusPoints: number;
      bonusKpi: number;
    }
  | {
      kind: 'phishing_caught';
      taskId: string;
      subject: string;
      pointsDelta: number;
      kpiDelta: number;
    }
  | {
      kind: 'phishing_failed';
      taskId: string;
      subject: string;
      kpiDelta: number;
    }
  | {
      kind: 'surprise_triggered';
      surpriseKind: SurpriseEventKind;
      title: string;
      body: string;
    }
  | {
      kind: 'surprise_resolved';
      surpriseKind: Exclude<SurprisePromptState['kind'], 'none'>;
      choiceId: string;
      summary: string;
      pointsDelta: number;
      kpiDelta: number;
    }
  | {
      kind: 'bounty_completed';
      rewardScore: number;
      rewardKpi: number;
      grantedToolId: ToolId | null;
    }
  | {
      kind: 'calendar_invalid_placement';
      taskId: string;
      reason: string;
      kpiDelta: number;
    }
  | {
      kind: 'calendar_overbook_purge';
      archivedCols: number[];
      kpiDelta: number;
    }
  | {
      kind: 'audit_mistake';
      taskId: string;
      app: 'sheets' | 'chat' | 'slides';
      reason: string;
      kpiDelta: number;
    }
  | {
      kind: 'hazard_triggered';
      hazard: 'windows_update';
      secondsLeft: number;
    }
  | {
      kind: 'hazard_expired';
      hazard: 'windows_update';
      kpiDelta: number;
    }
  | {
      kind: 'hazard_postponed';
      postponedCount: number;
    }
  | {
      kind: 'tool_earned';
      toolId: ToolId;
    }
  | {
      kind: 'tool_activated';
      toolId: ToolId;
    }
  | {
      kind: 'onboarding_advanced';
      step: OnboardingStepId;
    }
  | {
      kind: 'shift_ended';
      outcome: 'clocked_out' | 'fired';
      reason: string;
    };

export interface SimulationState {
  phase: ShiftPhase;
  difficulty: DifficultyId;
  modifier: ShiftModifierId;
  shiftMinutes: number;
  elapsedRealSec: number;
  kpiScore: number;
  tasks: OfficeTask[];
  calendarBoard: CalendarBoardCell[][];
  heldCalendarTaskId: string | null;
  calendarHoldLocked: boolean;
  calendarEscalationStage: number;
  tools: Record<ToolId, ToolState>;
  hazard: HazardState;
  activeBuffs: ActiveBuff[];
  surprisePrompt: SurprisePromptState;
  scheduledSurprises: ScheduledSurprise[];
  onboardingStep: OnboardingStepId;
  stats: ShiftStats;
  spawnCooldownSec: number;
  nextHazardCheckSec: number;
  nextSequenceId: number;
  usedContentIds: string[];
  terminationReason?: string;
}
