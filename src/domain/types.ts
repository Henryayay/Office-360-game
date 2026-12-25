export type ShiftPhase = 'lockscreen' | 'active' | 'fired' | 'clocked_out';

export type DifficultyId = 'intern' | 'analyst' | 'manager' | 'vp';

export interface DifficultyConfig {
  id: DifficultyId;
  displayTitle: string;
  subtitle: string;
  shiftRealSeconds: number;
  baseSpawnIntervalSec: number;
  backlogThreshold: number;
  kpiDrainPerOverflowTaskPerSec: number;
  slaMultiplier: number;
  hasOnboarding: boolean;
  hazardChancePerMinute: number;
}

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
    subtitle: 'Guided Day 1 onboarding, lighter queue, forgiving deadlines',
    shiftRealSeconds: 780,
    baseSpawnIntervalSec: 21,
    backlogThreshold: 5,
    kpiDrainPerOverflowTaskPerSec: 0.45,
    slaMultiplier: 1.35,
    hasOnboarding: true,
    hazardChancePerMinute: 0.04,
  },
  analyst: {
    id: 'analyst',
    displayTitle: 'Operations Analyst',
    subtitle: 'Standard 9-to-5 workload with steady cross-app requests',
    shiftRealSeconds: 800,
    baseSpawnIntervalSec: 16.5,
    backlogThreshold: 4,
    kpiDrainPerOverflowTaskPerSec: 0.65,
    slaMultiplier: 1.0,
    hasOnboarding: false,
    hazardChancePerMinute: 0.07,
  },
  manager: {
    id: 'manager',
    displayTitle: 'Senior Manager',
    subtitle: 'Heavy inbox volume, tighter SLAs, frequent fire drills',
    shiftRealSeconds: 820,
    baseSpawnIntervalSec: 13,
    backlogThreshold: 4,
    kpiDrainPerOverflowTaskPerSec: 0.9,
    slaMultiplier: 0.85,
    hasOnboarding: false,
    hazardChancePerMinute: 0.1,
  },
  vp: {
    id: 'vp',
    displayTitle: 'VP of Operations',
    subtitle: 'Relentless executive pace with thin backlog tolerance',
    shiftRealSeconds: 840,
    baseSpawnIntervalSec: 10.5,
    backlogThreshold: 3,
    kpiDrainPerOverflowTaskPerSec: 1.2,
    slaMultiplier: 0.72,
    hasOnboarding: false,
    hazardChancePerMinute: 0.13,
  },
};

export type AppId = 'mail' | 'sheets' | 'calendar' | 'chat' | 'notepad' | 'workhub';

export type TaskAppId = 'mail' | 'sheets' | 'calendar' | 'chat';

export interface AppMeta {
  id: AppId;
  title: string;
  shortLabel: string;
  shortcutKey: '1' | '2' | '3' | '4' | '5' | '6';
  accentColor: string;
  defaultSize: { width: number; height: number };
  defaultPos: { x: number; y: number };
}

export const APP_ORDER: readonly AppId[] = [
  'mail',
  'sheets',
  'calendar',
  'chat',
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
    defaultSize: { width: 820, height: 540 },
    defaultPos: { x: 104, y: 36 },
  },
  sheets: {
    id: 'sheets',
    title: 'Sheets 365',
    shortLabel: 'Sheets',
    shortcutKey: '2',
    accentColor: '#107C41',
    defaultSize: { width: 860, height: 550 },
    defaultPos: { x: 112, y: 64 },
  },
  calendar: {
    id: 'calendar',
    title: 'Calendar',
    shortLabel: 'Calendar',
    shortcutKey: '3',
    accentColor: '#038387',
    defaultSize: { width: 800, height: 540 },
    defaultPos: { x: 168, y: 48 },
  },
  chat: {
    id: 'chat',
    title: 'WorkChat',
    shortLabel: 'Chat',
    shortcutKey: '4',
    accentColor: '#6264A7',
    defaultSize: { width: 760, height: 520 },
    defaultPos: { x: 224, y: 82 },
  },
  notepad: {
    id: 'notepad',
    title: 'Notepad',
    shortLabel: 'Notepad',
    shortcutKey: '5',
    accentColor: '#4B5563',
    defaultSize: { width: 460, height: 420 },
    defaultPos: { x: 780, y: 54 },
  },
  workhub: {
    id: 'workhub',
    title: 'WorkHub KPI',
    shortLabel: 'WorkHub',
    shortcutKey: '6',
    accentColor: '#C43E1C',
    defaultSize: { width: 740, height: 560 },
    defaultPos: { x: 230, y: 48 },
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
export const CALENDAR_TOTAL_SLOTS = 16;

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

export interface MailTask {
  id: string;
  app: 'mail';
  from: string;
  fromRole: string;
  subject: string;
  incomingBody: string;
  replyTemplate: string;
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

export interface SheetDefect {
  rowIndex: number;
  colKey: string;
  currentValue: string | number;
  expectedValue: string | number;
  formulaHint: string;
  issueLabel: string;
  fixed: boolean;
}

export interface SheetReferenceKey {
  label: string;
  cellRef: string;
  value: string;
}

export interface SheetTask {
  id: string;
  app: 'sheets';
  fileName: string;
  sheetTab: string;
  title: string;
  columns: SheetColumn[];
  rows: Record<string, string | number>[];
  defects: SheetDefect[];
  referenceKey?: SheetReferenceKey;
  createdAtMin: number;
  dueAtMin: number;
  status: TaskStatus;
}

export interface CalendarTask {
  id: string;
  app: 'calendar';
  organizer: string;
  title: string;
  durationSlots: 1 | 2 | 3;
  earliestSlot: number;
  latestSlot: number;
  constraintText: string;
  attendeeBusySlots: number[];
  createdAtMin: number;
  dueAtMin: number;
  status: TaskStatus;
  scheduledStartSlot?: number;
}

export type ChatReplyQuality = 'optimal' | 'neutral' | 'blunder';

export interface ChatReplyOption {
  id: string;
  text: string;
  quality: ChatReplyQuality;
  responseText: string;
}

export interface ChatTask {
  id: string;
  app: 'chat';
  sender: string;
  senderRole: string;
  kind: 'triage' | 'cross_app' | 'onboarding';
  message: string;
  replies?: ChatReplyOption[];
  expectedValue?: string;
  sourceSheetName?: string;
  sourceMetricLabel?: string;
  createdAtMin: number;
  dueAtMin: number;
  status: TaskStatus;
  resolvedReply?: string;
  followUpMessage?: string;
}

export type OfficeTask = MailTask | SheetTask | CalendarTask | ChatTask;

export interface CalendarEvent {
  id: string;
  title: string;
  startSlot: number;
  durationSlots: number;
  category: 'fixed' | 'scheduled';
  organizer: string;
}

export type ToolId = 'dnd' | 'quick_template';

export interface ToolState {
  charges: number;
  maxCharges: number;
  activeRemainingSec: number;
  cooldownRemainingSec: number;
  streakProgress: number;
  streakNeeded: number;
}

export type HazardState =
  | { kind: 'none' }
  | { kind: 'windows_update'; secondsLeft: number; postponedCount: number };

export type OnboardingStepId =
  | 'mail_intro'
  | 'sheets_intro'
  | 'calendar_intro'
  | 'chat_intro'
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
  chatsResolved: number;
  crossAppResolved: number;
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
  shiftMinutes: number;
  elapsedRealSec: number;
  kpiScore: number;
  tasks: OfficeTask[];
  calendarEvents: CalendarEvent[];
  tools: Record<ToolId, ToolState>;
  hazard: HazardState;
  onboardingStep: OnboardingStepId;
  stats: ShiftStats;
  spawnCooldownSec: number;
  nextHazardCheckSec: number;
  nextSequenceId: number;
  usedContentIds: string[];
  terminationReason?: string;
}
