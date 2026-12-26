import { create } from 'zustand';
import {
  DIFFICULTY_ORDER,
  SHIFT_MODIFIER_ORDER,
  type CalendarRotation,
  type DifficultyId,
  type LeaderboardEntry,
  type ShiftGrade,
  type ShiftModifierId,
  type SimulationEvent,
  type SimulationState,
  type SlideFixPayload,
  type ToolId,
} from '../domain/types';
import {
  activateTool,
  completeMailTask,
  computeAccuracyPct,
  computeAverageWpm,
  computeShiftGrade,
  createInitialSimulation,
  createLockScreenSimulation,
  fixSheetCell,
  flagSheetAnomaly,
  placeCalendarPiece,
  postponeHazard,
  reportMailPhishing,
  resolveChatCrossApp,
  resolveChatTriage,
  resolveSlideElement,
  resolveSurprisePrompt,
  rotateCalendarTask,
  tickSimulation,
  toggleHoldCalendarTask,
  type CalendarHoldResult,
  type CalendarPlaceResult,
  type ChatCrossAppResult,
  type ChatTriageResult,
  type HazardPostponeResult,
  type MailCompletionMetrics,
  type MailPhishingResult,
  type SheetFixResult,
  type SlideFixResult,
  type SurpriseResolveResult,
  type ToolActivationResult,
} from '../engine/simulation';
import { useDesktopStore } from './desktopStore';

const LEADERBOARD_STORAGE_KEY = 'office360_leaderboard_v1';
const MAX_LEADERBOARD_ENTRIES = 25;
const VALID_GRADES = new Set<ShiftGrade>(['S', 'A', 'B', 'C', 'D']);

export type SimulationEventListener = (events: SimulationEvent[]) => void;

export interface GameStoreState {
  sim: SimulationState;
  leaderboard: LeaderboardEntry[];
  eventListener: SimulationEventListener | null;
  setEventListener: (listener: SimulationEventListener | null) => void;
  setShiftModifier: (modifier: ShiftModifierId) => void;
  startShift: (difficulty: DifficultyId, modifier?: ShiftModifierId) => void;
  returnToLockScreen: () => void;
  stepTick: (dtSec: number) => SimulationEvent[];
  submitMailReply: (taskId: string, metrics: MailCompletionMetrics) => SimulationEvent[];
  submitMailPhishingReport: (taskId: string) => MailPhishingResult;
  submitSheetCell: (
    taskId: string,
    rowIndex: number,
    colKey: string,
    enteredValue: string | number
  ) => SheetFixResult;
  submitSheetAnomalyFlag: (
    taskId: string,
    rowIndex: number,
    colKey: string
  ) => SheetFixResult;
  submitCalendarPiece: (
    taskId: string,
    anchorCol: number,
    anchorRow: number,
    rotation?: CalendarRotation
  ) => CalendarPlaceResult;
  rotateCalendarInvite: (taskId: string) => SimulationEvent[];
  toggleHoldCalendarInvite: (taskId: string) => CalendarHoldResult;
  submitChatTriage: (taskId: string, replyId: string) => ChatTriageResult;
  submitChatCrossApp: (taskId: string, submittedValue: string) => ChatCrossAppResult;
  submitSlideFix: (
    taskId: string,
    elementId: string,
    payload: SlideFixPayload
  ) => SlideFixResult;
  triggerTool: (toolId: ToolId) => ToolActivationResult;
  dismissHazard: () => HazardPostponeResult;
  submitSurpriseChoice: (choiceId: string) => SurpriseResolveResult;
  clearLeaderboard: () => void;
}

function getStorage(): Storage | null {
  try {
    if (
      typeof globalThis !== 'undefined' &&
      'localStorage' in globalThis &&
      globalThis.localStorage
    ) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function isValidLeaderboardEntry(value: unknown): value is LeaderboardEntry {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const entry = value as Record<string, unknown>;
  const modifierValid =
    entry.modifier === undefined ||
    (typeof entry.modifier === 'string' &&
      (SHIFT_MODIFIER_ORDER as readonly string[]).includes(entry.modifier));
  return (
    typeof entry.id === 'string' &&
    typeof entry.difficulty === 'string' &&
    (DIFFICULTY_ORDER as readonly string[]).includes(entry.difficulty) &&
    modifierValid &&
    typeof entry.dateIso === 'string' &&
    typeof entry.score === 'number' &&
    Number.isFinite(entry.score) &&
    typeof entry.grade === 'string' &&
    VALID_GRADES.has(entry.grade as ShiftGrade) &&
    typeof entry.avgWpm === 'number' &&
    typeof entry.accuracyPct === 'number' &&
    typeof entry.tasksCompleted === 'number' &&
    typeof entry.survived === 'boolean'
  );
}

function loadLeaderboard(): LeaderboardEntry[] {
  const storage = getStorage();
  if (!storage) {
    return [];
  }
  try {
    const raw = storage.getItem(LEADERBOARD_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(isValidLeaderboardEntry).slice(0, MAX_LEADERBOARD_ENTRIES);
  } catch {
    return [];
  }
}

function persistLeaderboard(entries: LeaderboardEntry[]): void {
  const storage = getStorage();
  if (!storage) {
    return;
  }
  try {
    storage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    return;
  }
}

function buildLeaderboardEntry(sim: SimulationState): LeaderboardEntry {
  return {
    id: `run-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    difficulty: sim.difficulty,
    modifier: sim.modifier,
    dateIso: new Date().toISOString(),
    score: sim.stats.score,
    grade: computeShiftGrade(sim),
    avgWpm: computeAverageWpm(sim.stats),
    accuracyPct: computeAccuracyPct(sim.stats),
    tasksCompleted: sim.stats.tasksCompleted,
    survived: sim.phase === 'clocked_out',
  };
}

function dispatchSideEffects(
  events: SimulationEvent[],
  nextSim: SimulationState,
  listener: SimulationEventListener | null,
  recordLeaderboard: (entry: LeaderboardEntry) => void
): void {
  if (events.length === 0) {
    return;
  }

  const pushToast = useDesktopStore.getState().pushToast;

  for (const event of events) {
    switch (event.kind) {
      case 'task_spawned':
        pushToast({
          app: event.app,
          title: event.title,
          body: event.body,
          urgency: event.urgency,
        });
        break;
      case 'task_missed':
        pushToast({
          app: event.app,
          title: 'SLA Missed',
          body: event.title,
          urgency: 'high',
        });
        break;
      case 'calendar_lines_cleared':
        pushToast({
          app: 'calendar',
          title:
            event.linesCleared === 1
              ? 'Calendar Line Cleared!'
              : `${event.linesCleared}x Calendar Combo Clear!`,
          body: `+${event.bonusPoints} pts & +${event.bonusKpi} KPI bonus.`,
          urgency: 'normal',
        });
        break;
      case 'phishing_caught':
        pushToast({
          app: 'mail',
          title: 'Phishing Trap Reported!',
          body: `Blocked "${event.subject}" (+${event.pointsDelta} pts, +${event.kpiDelta} KPI).`,
          urgency: 'normal',
        });
        break;
      case 'phishing_failed':
        pushToast({
          app: 'mail',
          title: 'IT Security Drill Failed',
          body: `Replied to phishing email "${event.subject}" (${event.kpiDelta} KPI).`,
          urgency: 'high',
        });
        break;
      case 'surprise_triggered':
        pushToast({
          app: 'system',
          title: event.title,
          body: event.body,
          urgency: event.surpriseKind === 'vpn_reconnect' ? 'high' : 'normal',
        });
        break;
      case 'surprise_resolved':
        pushToast({
          app: 'workhub',
          title: 'Shift Event Update',
          body: event.summary,
          urgency: event.kpiDelta < 0 ? 'high' : 'normal',
        });
        break;
      case 'bounty_completed':
        pushToast({
          app: 'workhub',
          title: 'Spot-Check Bounty Cleared!',
          body:
            event.grantedToolId === 'quick_template'
              ? `+${event.rewardScore} pts, +${event.rewardKpi} KPI, and +1 Quick Template charge!`
              : event.grantedToolId === 'dnd'
                ? `+${event.rewardScore} pts, +${event.rewardKpi} KPI, and +1 Do Not Disturb charge!`
                : `+${event.rewardScore} pts and +${event.rewardKpi} KPI (tool cap bonus included)!`,
          urgency: 'normal',
        });
        break;
      case 'calendar_invalid_placement':
        pushToast({
          app: 'calendar',
          title: 'Scheduling Conflict',
          body: `${event.reason} (${event.kpiDelta} KPI)`,
          urgency: 'high',
        });
        break;
      case 'calendar_overbook_purge':
        pushToast({
          app: 'calendar',
          title: 'Emergency Calendar Purge',
          body: `Cleared ${event.archivedCols.length} overbooked day column${event.archivedCols.length === 1 ? '' : 's'} (${event.kpiDelta} KPI).`,
          urgency: 'high',
        });
        break;
      case 'audit_mistake':
        pushToast({
          app: event.app,
          title: 'QA Audit Penalty',
          body: event.reason,
          urgency: 'high',
        });
        break;
      case 'tool_earned':
        pushToast({
          app: 'workhub',
          title: 'Tool Charge Ready',
          body:
            event.toolId === 'dnd'
              ? 'Do Not Disturb gained +1 charge.'
              : 'Quick Template gained +1 charge.',
          urgency: 'normal',
        });
        break;
      case 'hazard_triggered':
        pushToast({
          app: 'system',
          title: 'Windows Update Required',
          body: `Workstation restart in ${Math.round(event.secondsLeft)}s. Postpone immediately.`,
          urgency: 'high',
        });
        break;
      case 'hazard_expired':
        pushToast({
          app: 'system',
          title: 'Forced Windows Update Reboot',
          body: 'Workstation security update interrupted your shift.',
          urgency: 'high',
        });
        break;
      case 'onboarding_advanced':
        if (event.step === 'done') {
          pushToast({
            app: 'workhub',
            title: 'Onboarding Complete',
            body: 'Great start. Regular shift requests are now live.',
            urgency: 'normal',
          });
        }
        break;
      case 'shift_ended':
        recordLeaderboard(buildLeaderboardEntry(nextSim));
        break;
      case 'task_completed':
      case 'hazard_postponed':
      case 'tool_activated':
        break;
    }
  }

  if (listener) {
    listener(events);
  }
}

export const useGameStore = create<GameStoreState>((set, get) => {
  const appendLeaderboard = (entry: LeaderboardEntry) => {
    const updated = [...get().leaderboard, entry]
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_LEADERBOARD_ENTRIES);
    persistLeaderboard(updated);
    set({ leaderboard: updated });
  };

  return {
    sim: createLockScreenSimulation('intern'),
    leaderboard: loadLeaderboard(),
    eventListener: null,

    setEventListener: (listener) => set({ eventListener: listener }),

    setShiftModifier: (modifier) => {
      const current = get().sim;
      if (current.phase !== 'lockscreen') {
        return;
      }
      set({ sim: { ...current, modifier } });
    },

    startShift: (difficulty, modifier) => {
      const nextModifier = modifier ?? get().sim.modifier ?? 'standard';
      const initialSim = createInitialSimulation(difficulty, Math.random, nextModifier);
      useDesktopStore.getState().resetDesktopForShift(difficulty);
      set({ sim: initialSim });
    },

    returnToLockScreen: () => {
      const current = get().sim;
      set({ sim: createLockScreenSimulation(current.difficulty, current.modifier) });
    },

    stepTick: (dtSec) => {
      const result = tickSimulation(get().sim, dtSec);
      if (result.state !== get().sim) {
        set({ sim: result.state });
      }
      dispatchSideEffects(result.events, result.state, get().eventListener, appendLeaderboard);
      return result.events;
    },

    submitMailReply: (taskId, metrics) => {
      const result = completeMailTask(get().sim, taskId, metrics);
      set({ sim: result.state });
      dispatchSideEffects(result.events, result.state, get().eventListener, appendLeaderboard);
      return result.events;
    },

    submitMailPhishingReport: (taskId) => {
      const result = reportMailPhishing(get().sim, taskId);
      set({ sim: result.state });
      dispatchSideEffects(result.events, result.state, get().eventListener, appendLeaderboard);
      return result;
    },

    submitSheetCell: (taskId, rowIndex, colKey, enteredValue) => {
      const result = fixSheetCell(get().sim, taskId, rowIndex, colKey, enteredValue);
      set({ sim: result.state });
      dispatchSideEffects(result.events, result.state, get().eventListener, appendLeaderboard);
      return result;
    },

    submitSheetAnomalyFlag: (taskId, rowIndex, colKey) => {
      const result = flagSheetAnomaly(get().sim, taskId, rowIndex, colKey);
      set({ sim: result.state });
      dispatchSideEffects(result.events, result.state, get().eventListener, appendLeaderboard);
      return result;
    },

    submitCalendarPiece: (taskId, anchorCol, anchorRow, rotation) => {
      const result = placeCalendarPiece(get().sim, taskId, anchorCol, anchorRow, rotation);
      set({ sim: result.state });
      dispatchSideEffects(result.events, result.state, get().eventListener, appendLeaderboard);
      return result;
    },

    rotateCalendarInvite: (taskId) => {
      const result = rotateCalendarTask(get().sim, taskId);
      set({ sim: result.state });
      dispatchSideEffects(result.events, result.state, get().eventListener, appendLeaderboard);
      return result.events;
    },

    toggleHoldCalendarInvite: (taskId) => {
      const result = toggleHoldCalendarTask(get().sim, taskId);
      set({ sim: result.state });
      dispatchSideEffects(result.events, result.state, get().eventListener, appendLeaderboard);
      return result;
    },

    submitChatTriage: (taskId, replyId) => {
      const result = resolveChatTriage(get().sim, taskId, replyId);
      set({ sim: result.state });
      dispatchSideEffects(result.events, result.state, get().eventListener, appendLeaderboard);
      return result;
    },

    submitChatCrossApp: (taskId, submittedValue) => {
      const result = resolveChatCrossApp(get().sim, taskId, submittedValue);
      set({ sim: result.state });
      dispatchSideEffects(result.events, result.state, get().eventListener, appendLeaderboard);
      return result;
    },

    submitSlideFix: (taskId, elementId, payload) => {
      const result = resolveSlideElement(get().sim, taskId, elementId, payload);
      set({ sim: result.state });
      dispatchSideEffects(result.events, result.state, get().eventListener, appendLeaderboard);
      return result;
    },

    triggerTool: (toolId) => {
      const result = activateTool(get().sim, toolId);
      set({ sim: result.state });
      dispatchSideEffects(result.events, result.state, get().eventListener, appendLeaderboard);
      return result;
    },

    dismissHazard: () => {
      const result = postponeHazard(get().sim);
      set({ sim: result.state });
      dispatchSideEffects(result.events, result.state, get().eventListener, appendLeaderboard);
      return result;
    },

    submitSurpriseChoice: (choiceId) => {
      const result = resolveSurprisePrompt(get().sim, choiceId);
      set({ sim: result.state });
      dispatchSideEffects(result.events, result.state, get().eventListener, appendLeaderboard);
      return result;
    },

    clearLeaderboard: () => {
      persistLeaderboard([]);
      set({ leaderboard: [] });
    },
  };
});
