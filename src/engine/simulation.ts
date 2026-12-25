import {
  CALENDAR_TOTAL_SLOTS,
  DIFFICULTY_CONFIG,
  KPI_TIERS,
  SHIFT_DURATION_MINUTES,
  SHIFT_START_HOUR,
  WORKDAY_SCHEDULE,
  type CalendarEvent,
  type CalendarTask,
  type ChatReplyQuality,
  type ChatTask,
  type DifficultyId,
  type KpiTierConfig,
  type MailTask,
  type OfficeTask,
  type OnboardingStepId,
  type SheetTask,
  type ShiftGrade,
  type ShiftStats,
  type SimulationEvent,
  type SimulationState,
  type TaskAppId,
  type ToolId,
  type ToolState,
  type WorkdayPeriodConfig,
} from '../domain/types';
import {
  CALENDAR_TEMPLATES,
  CHAT_TRIAGE_TEMPLATES,
  CROSS_APP_CHAT_TEMPLATES,
  INITIAL_FIXED_CALENDAR_EVENTS,
  MAIL_TEMPLATES,
  SHEET_TEMPLATES,
  createOnboardingCalendarTask,
  createOnboardingChatTask,
  createOnboardingMailTask,
  createOnboardingSheetTask,
} from './contentBank';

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

export interface SheetFixResult extends SimulationStepResult {
  accepted: boolean;
  completed: boolean;
}

export interface CalendarPlacementValidation {
  valid: boolean;
  reason?: string;
}

export interface CalendarScheduleResult extends SimulationStepResult {
  accepted: boolean;
  reason?: string;
}

export interface ChatTriageResult extends SimulationStepResult {
  accepted: boolean;
  quality?: ChatReplyQuality;
}

export interface ChatCrossAppResult extends SimulationStepResult {
  accepted: boolean;
}

export interface ToolActivationResult extends SimulationStepResult {
  activated: boolean;
  reason?: string;
  completedTaskId?: string;
}

export interface HazardPostponeResult extends SimulationStepResult {
  postponed: boolean;
}

const INITIAL_KPI_SCORE = 80;
const MAX_PENDING_TASKS = 10;
const HAZARD_DURATION_SEC = 25;
const HAZARD_REBOOT_KPI_PENALTY = 18;
const DND_DURATION_SEC = 30;
const DND_COOLDOWN_SEC = 45;
const QUICK_TEMPLATE_COOLDOWN_SEC = 20;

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
    chatsResolved: 0,
    crossAppResolved: 0,
    currentStreak: 0,
    bestStreak: 0,
    score: 0,
    hazardsPostponed: 0,
  };
}

function createInitialTools(): Record<ToolId, ToolState> {
  return {
    dnd: {
      charges: 1,
      maxCharges: 2,
      activeRemainingSec: 0,
      cooldownRemainingSec: 0,
      streakProgress: 0,
      streakNeeded: 4,
    },
    quick_template: {
      charges: 1,
      maxCharges: 2,
      activeRemainingSec: 0,
      cooldownRemainingSec: 0,
      streakProgress: 0,
      streakNeeded: 5,
    },
  };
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

export function formatSlotTime(slot: number): string {
  return formatShiftTime(slot * 30);
}

export function getUnreadCounts(state: SimulationState): Record<TaskAppId, number> {
  const counts: Record<TaskAppId, number> = {
    mail: 0,
    sheets: 0,
    calendar: 0,
    chat: 0,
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

export function validateCalendarPlacement(
  calendarEvents: readonly CalendarEvent[],
  task: Pick<CalendarTask, 'durationSlots' | 'earliestSlot' | 'latestSlot' | 'attendeeBusySlots'>,
  startSlot: number
): CalendarPlacementValidation {
  if (!Number.isInteger(startSlot)) {
    return { valid: false, reason: 'Invalid time slot.' };
  }
  const endSlot = startSlot + task.durationSlots;
  if (startSlot < 0 || endSlot > CALENDAR_TOTAL_SLOTS) {
    return { valid: false, reason: 'Meeting extends outside 9:00 AM - 5:00 PM hours.' };
  }
  if (startSlot < task.earliestSlot || endSlot > task.latestSlot) {
    return {
      valid: false,
      reason: `Must fit within ${formatSlotTime(task.earliestSlot)} - ${formatSlotTime(task.latestSlot)}.`,
    };
  }
  for (let slot = startSlot; slot < endSlot; slot += 1) {
    if (task.attendeeBusySlots.includes(slot)) {
      return {
        valid: false,
        reason: `Attendee is busy at ${formatSlotTime(slot)}.`,
      };
    }
  }
  for (const event of calendarEvents) {
    const eventEnd = event.startSlot + event.durationSlots;
    const overlaps = startSlot < eventEnd && endSlot > event.startSlot;
    if (overlaps) {
      return {
        valid: false,
        reason: `Conflicts with "${event.title}".`,
      };
    }
  }
  return { valid: true };
}

function findValidStartSlots(
  calendarEvents: readonly CalendarEvent[],
  task: Pick<CalendarTask, 'durationSlots' | 'earliestSlot' | 'latestSlot' | 'attendeeBusySlots'>
): number[] {
  const valid: number[] = [];
  for (let slot = task.earliestSlot; slot + task.durationSlots <= task.latestSlot; slot += 1) {
    if (validateCalendarPlacement(calendarEvents, task, slot).valid) {
      valid.push(slot);
    }
  }
  return valid;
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
        title: `Mail: ${task.from}`,
        body: task.subject,
        urgency: task.importance,
      };
    case 'sheets':
      return {
        title: `Sheets Audit: ${task.fileName}`,
        body: task.title,
        urgency: 'normal',
      };
    case 'calendar':
      return {
        title: `Invite: ${task.organizer}`,
        body: `${task.title} (${task.constraintText})`,
        urgency: 'normal',
      };
    case 'chat':
      return {
        title: `Chat: ${task.sender}`,
        body: task.message.length > 80 ? `${task.message.slice(0, 77)}...` : task.message,
        urgency: task.kind === 'cross_app' ? 'high' : 'normal',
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
  }
}

function spawnMailTask(state: SimulationState, rng: Rng): { state: SimulationState; task: MailTask } {
  const config = DIFFICULTY_CONFIG[state.difficulty];
  const tpl = pickFromPool(MAIL_TEMPLATES, state.usedContentIds, rng);
  const { id, nextSequenceId } = nextId(state, 'mail');
  const sla = Math.round(tpl.slaMinutes * config.slaMultiplier);
  const task: MailTask = {
    id,
    app: 'mail',
    from: tpl.from,
    fromRole: tpl.fromRole,
    subject: tpl.subject,
    incomingBody: tpl.incomingBody,
    replyTemplate: tpl.replyTemplate,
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

function spawnSheetTask(state: SimulationState, rng: Rng): { state: SimulationState; task: SheetTask } {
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
    defects: tpl.defects.map((d) => ({ ...d, fixed: false })),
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
  const feasible = CALENDAR_TEMPLATES.filter(
    (tpl) =>
      !pendingTitles.has(tpl.title) && findValidStartSlots(state.calendarEvents, tpl).length > 0
  );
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
    durationSlots: tpl.durationSlots,
    earliestSlot: tpl.earliestSlot,
    latestSlot: tpl.latestSlot,
    constraintText: tpl.constraintText,
    attendeeBusySlots: [...tpl.attendeeBusySlots],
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

function spawnNextRandomTask(
  state: SimulationState,
  rng: Rng
): { state: SimulationState; task: OfficeTask } {
  const dndActive = state.tools.dnd.activeRemainingSec > 0;
  const roll = rng();
  let chosen: TaskAppId;
  if (dndActive) {
    if (roll < 0.45) {
      chosen = 'mail';
    } else if (roll < 0.78) {
      chosen = 'sheets';
    } else {
      chosen = 'calendar';
    }
  } else {
    if (roll < 0.34) {
      chosen = 'mail';
    } else if (roll < 0.56) {
      chosen = 'sheets';
    } else if (roll < 0.76) {
      chosen = 'calendar';
    } else {
      chosen = 'chat';
    }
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

export function createLockScreenSimulation(difficulty: DifficultyId = 'intern'): SimulationState {
  return {
    phase: 'lockscreen',
    difficulty,
    shiftMinutes: 0,
    elapsedRealSec: 0,
    kpiScore: INITIAL_KPI_SCORE,
    tasks: [],
    calendarEvents: INITIAL_FIXED_CALENDAR_EVENTS.map((e) => ({ ...e })),
    tools: createInitialTools(),
    hazard: { kind: 'none' },
    onboardingStep: DIFFICULTY_CONFIG[difficulty].hasOnboarding ? 'mail_intro' : 'done',
    stats: createEmptyStats(),
    spawnCooldownSec: DIFFICULTY_CONFIG[difficulty].baseSpawnIntervalSec,
    nextHazardCheckSec: 45,
    nextSequenceId: 1,
    usedContentIds: [],
  };
}

export function createInitialSimulation(
  difficulty: DifficultyId,
  rng: Rng = Math.random
): SimulationState {
  const config = DIFFICULTY_CONFIG[difficulty];
  const base: SimulationState = {
    phase: 'active',
    difficulty,
    shiftMinutes: 0,
    elapsedRealSec: 0,
    kpiScore: INITIAL_KPI_SCORE,
    tasks: [],
    calendarEvents: INITIAL_FIXED_CALENDAR_EVENTS.map((e) => ({ ...e })),
    tools: createInitialTools(),
    hazard: { kind: 'none' },
    onboardingStep: config.hasOnboarding ? 'mail_intro' : 'done',
    stats: createEmptyStats(),
    spawnCooldownSec: Math.round(config.baseSpawnIntervalSec * 0.65),
    nextHazardCheckSec: 45,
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
  const withSheet = spawnSheetTask(withMail, rng).state;
  return withSheet;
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
    chat_intro: 'done',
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

  return {
    ...state,
    onboardingStep: 'done',
    spawnCooldownSec: 4,
  };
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
  const streakBonus = Math.min(120, Math.max(0, newStreak - 1) * 15);
  const totalPoints = basePoints + streakBonus;
  const nextKpi = clampKpi(state.kpiScore + kpiGain);

  const nextTools: Record<ToolId, ToolState> = {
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

  return {
    ...state,
    kpiScore: nextKpi,
    tools: nextTools,
    stats: {
      ...state.stats,
      tasksCompleted: state.stats.tasksCompleted + 1,
      currentStreak: newStreak,
      bestStreak: Math.max(state.stats.bestStreak, newStreak),
      score: state.stats.score + totalPoints,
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

  let nextTools: Record<ToolId, ToolState> = {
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

  let nextKpi = state.kpiScore;
  let nextStats = { ...state.stats };
  let nextHazard = state.hazard;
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

  let missedOnboarding = false;
  const updatedTasks = state.tasks.map((task): OfficeTask => {
    if (task.status !== 'pending' || nextShiftMinutes < task.dueAtMin) {
      return task;
    }
    const penalty =
      task.app === 'mail' && task.importance === 'high'
        ? 15
        : task.app === 'chat' && task.kind === 'cross_app'
          ? 14
          : state.onboardingStep !== 'done'
            ? 8
            : 10;
    nextKpi = clampKpi(nextKpi - penalty);
    nextStats = {
      ...nextStats,
      tasksMissed: nextStats.tasksMissed + 1,
      currentStreak: 0,
    };
    terminationHint = `Missed SLA on ${taskMissedTitle(task)}.`;
    events.push({
      kind: 'task_missed',
      taskId: task.id,
      app: task.app,
      title: taskMissedTitle(task),
      kpiDelta: -penalty,
    });
    if (state.onboardingStep !== 'done' && task.id.startsWith('onboard-')) {
      missedOnboarding = true;
    }
    return { ...task, status: 'missed' };
  });

  let nextState: SimulationState = {
    ...state,
    shiftMinutes: nextShiftMinutes,
    elapsedRealSec: nextElapsed,
    kpiScore: nextKpi,
    tasks: updatedTasks,
    tools: nextTools,
    hazard: nextHazard,
    stats: nextStats,
  };

  if (missedOnboarding) {
    nextState = advanceOnboardingStep(nextState, events);
  }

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
    const nextSpawnCooldown = nextState.spawnCooldownSec - dt;
    if (nextSpawnCooldown <= 0) {
      const period = getWorkdayPeriod(nextState.shiftMinutes);
      const jitter = 0.85 + rng() * 0.3;
      const resetCooldown = Math.max(
        4,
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

    if (
      nextState.hazard.kind === 'none' &&
      nextState.shiftMinutes >= 60 &&
      nextState.shiftMinutes <= 455
    ) {
      const nextHazardCheck = nextState.nextHazardCheckSec - dt;
      if (nextHazardCheck <= 0) {
        const checkInterval = 30;
        if (rng() < config.hazardChancePerMinute * 0.5) {
          nextState = {
            ...nextState,
            hazard: {
              kind: 'windows_update',
              secondsLeft: HAZARD_DURATION_SEC,
              postponedCount: nextState.stats.hazardsPostponed,
            },
            nextHazardCheckSec: 75,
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
  const safeWpm = Math.max(0, Math.round(metrics.wpm));
  const safeChars = Math.max(0, Math.round(metrics.charsTyped));
  const safeTypos = Math.max(0, Math.round(metrics.typos));
  const accuracyRatio = safeChars > 0 ? Math.max(0, (safeChars - safeTypos) / safeChars) : 1;

  const basePoints = target.importance === 'high' ? 160 : 120;
  const speedBonus = Math.min(80, Math.round(safeWpm * 0.7));
  const accuracyBonus = accuracyRatio >= 0.98 ? 40 : accuracyRatio >= 0.92 ? 20 : 0;
  const kpiGain = (target.importance === 'high' ? 6.5 : 4.5) + (safeTypos === 0 ? 1 : 0);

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
  if (normalizeComparableValue(enteredValue) !== normalizeComparableValue(defect.expectedValue)) {
    return { state, accepted: false, completed: false, events: [] };
  }

  const updatedDefects = target.defects.map((d, idx) =>
    idx === defectIndex ? { ...d, fixed: true, currentValue: d.expectedValue } : d
  );
  const updatedRows = target.rows.map((row, idx) =>
    idx === rowIndex ? { ...row, [colKey]: defect.expectedValue } : row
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
    nextState = applyTaskSuccess(nextState, 'sheets', taskId, 180, 6, events);
    if (nextState.onboardingStep === 'sheets_intro' && taskId.startsWith('onboard-')) {
      nextState = advanceOnboardingStep(nextState, events);
    }
  }

  return { state: nextState, accepted: true, completed: allFixed, events };
}

export function scheduleCalendarTask(
  state: SimulationState,
  taskId: string,
  startSlot: number
): CalendarScheduleResult {
  if (state.phase !== 'active') {
    return { state, accepted: false, reason: 'Shift is not active.', events: [] };
  }
  const target = state.tasks.find(
    (t): t is CalendarTask => t.id === taskId && t.app === 'calendar' && t.status === 'pending'
  );
  if (!target) {
    return { state, accepted: false, reason: 'Meeting invite not found.', events: [] };
  }

  const validation = validateCalendarPlacement(state.calendarEvents, target, startSlot);
  if (!validation.valid) {
    return { state, accepted: false, reason: validation.reason, events: [] };
  }

  const newEvent: CalendarEvent = {
    id: `evt-${target.id}`,
    title: target.title,
    startSlot,
    durationSlots: target.durationSlots,
    category: 'scheduled',
    organizer: target.organizer,
  };

  const events: SimulationEvent[] = [];
  let nextState: SimulationState = {
    ...state,
    calendarEvents: [...state.calendarEvents, newEvent],
    tasks: state.tasks.map((t) =>
      t.id === taskId ? { ...t, status: 'completed', scheduledStartSlot: startSlot } : t
    ),
    stats: {
      ...state.stats,
      meetingsScheduled: state.stats.meetingsScheduled + 1,
    },
  };

  nextState = applyTaskSuccess(nextState, 'calendar', taskId, 150, 5, events);
  if (nextState.onboardingStep === 'calendar_intro' && taskId.startsWith('onboard-')) {
    nextState = advanceOnboardingStep(nextState, events);
  }

  return { state: nextState, accepted: true, events };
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
    nextState = applyTaskSuccess(nextState, 'chat', taskId, 140, 5, events);
  } else if (option.quality === 'neutral') {
    const nextKpi = clampKpi(nextState.kpiScore + 1.5);
    events.push({
      kind: 'task_completed',
      taskId,
      app: 'chat',
      pointsDelta: 60,
      kpiDelta: Math.round((nextKpi - nextState.kpiScore) * 100) / 100,
    });
    nextState = {
      ...nextState,
      kpiScore: nextKpi,
      stats: {
        ...nextState.stats,
        tasksCompleted: nextState.stats.tasksCompleted + 1,
        score: nextState.stats.score + 60,
      },
    };
  } else {
    const nextKpi = clampKpi(nextState.kpiScore - 6);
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
      'Critical Teams chat escalation blunder dropped KPI to zero.',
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

  nextState = applyTaskSuccess(nextState, 'chat', taskId, 200, 6.5, events);

  if (nextState.onboardingStep === 'chat_intro' && taskId.startsWith('onboard-')) {
    nextState = advanceOnboardingStep(nextState, events);
  }

  return { state: nextState, accepted: true, events };
}

function targetHasExpectedValue(task: ChatTask): boolean {
  return typeof task.expectedValue === 'string' && task.expectedValue.length > 0;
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
    (t): t is MailTask => t.app === 'mail' && t.status === 'pending'
  );
  if (pendingMails.length === 0) {
    return { state, activated: false, reason: 'No pending emails to auto-reply.', events: [] };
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
  const nextKpi = clampKpi(state.kpiScore + 1.5);
  return {
    postponed: true,
    events: [{ kind: 'hazard_postponed', postponedCount: nextPostponedCount }],
    state: {
      ...state,
      kpiScore: nextKpi,
      hazard: { kind: 'none' },
      nextHazardCheckSec: 65,
      stats: {
        ...state.stats,
        hazardsPostponed: nextPostponedCount,
        score: state.stats.score + 40,
      },
    },
  };
}
