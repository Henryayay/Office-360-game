import { describe, expect, it } from 'vitest';
import {
  DIFFICULTY_CONFIG,
  SHIFT_DURATION_MINUTES,
  type CalendarTask,
  type ChatTask,
  type MailTask,
  type SheetTask,
  type SimulationState,
} from '../domain/types';
import {
  CALENDAR_TEMPLATES,
  CHAT_TRIAGE_TEMPLATES,
  INITIAL_FIXED_CALENDAR_EVENTS,
  MAIL_TEMPLATES,
  SHEET_TEMPLATES,
} from './contentBank';
import {
  activateTool,
  completeMailTask,
  computeAccuracyPct,
  computeAverageWpm,
  computeShiftGrade,
  createInitialSimulation,
  fixSheetCell,
  formatShiftTime,
  getKpiTier,
  getPendingTaskCount,
  getUnreadCounts,
  getWorkdayPeriod,
  postponeHazard,
  resolveChatCrossApp,
  resolveChatTriage,
  scheduleCalendarTask,
  tickSimulation,
  validateCalendarPlacement,
} from './simulation';

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe('content bank invariants', () => {
  it('provides at least the required counts and valid corporate templates', () => {
    expect(MAIL_TEMPLATES.length).toBeGreaterThanOrEqual(18);
    expect(SHEET_TEMPLATES.length).toBeGreaterThanOrEqual(10);
    expect(CALENDAR_TEMPLATES.length).toBeGreaterThanOrEqual(12);
    expect(CHAT_TRIAGE_TEMPLATES.length).toBeGreaterThanOrEqual(14);

    for (const mail of MAIL_TEMPLATES) {
      expect(mail.replyTemplate.length).toBeGreaterThanOrEqual(85);
      expect(mail.replyTemplate.length).toBeLessThanOrEqual(210);
    }

    for (const cal of CALENDAR_TEMPLATES) {
      let validCount = 0;
      for (let slot = cal.earliestSlot; slot + cal.durationSlots <= cal.latestSlot; slot += 1) {
        if (validateCalendarPlacement(INITIAL_FIXED_CALENDAR_EVENTS, cal, slot).valid) {
          validCount += 1;
        }
      }
      expect(validCount).toBeGreaterThan(0);
    }

    for (const chat of CHAT_TRIAGE_TEMPLATES) {
      const qualities = new Set(chat.replies.map((r) => r.quality));
      expect(qualities.has('optimal')).toBe(true);
      expect(qualities.has('neutral')).toBe(true);
      expect(qualities.has('blunder')).toBe(true);
    }
  });
});

describe('clock progression and workday periods', () => {
  it('formats shift times cleanly and reaches clocked_out at 5:00 PM', () => {
    expect(formatShiftTime(0)).toBe('9:00 AM');
    expect(formatShiftTime(180)).toBe('12:00 PM');
    expect(formatShiftTime(215)).toBe('12:35 PM');
    expect(formatShiftTime(480)).toBe('5:00 PM');

    expect(getWorkdayPeriod(0).id).toBe('morning_warmup');
    expect(getWorkdayPeriod(60).id).toBe('standup_ramp');
    expect(getWorkdayPeriod(120).id).toBe('pre_lunch_rush');
    expect(getWorkdayPeriod(200).id).toBe('lunch_lull');
    expect(getWorkdayPeriod(270).id).toBe('afternoon_dump');
    expect(getWorkdayPeriod(360).id).toBe('client_fire_drill');
    expect(getWorkdayPeriod(450).id).toBe('eod_climax');

    const rng = makeSeededRng(42);
    let state = createInitialSimulation('analyst', rng);
    state = {
      ...state,
      tasks: [],
      spawnCooldownSec: 9999,
      nextHazardCheckSec: 9999,
    };

    const totalSec = DIFFICULTY_CONFIG.analyst.shiftRealSeconds;
    let endedEvent: string | null = null;
    for (let elapsed = 0; elapsed < totalSec + 10 && state.phase === 'active'; elapsed += 5) {
      const step = tickSimulation(state, 5, rng);
      state = step.state;
      const shiftEnd = step.events.find((e) => e.kind === 'shift_ended');
      if (shiftEnd && shiftEnd.kind === 'shift_ended') {
        endedEvent = shiftEnd.outcome;
      }
    }

    expect(state.phase).toBe('clocked_out');
    expect(state.shiftMinutes).toBe(SHIFT_DURATION_MINUTES);
    expect(endedEvent).toBe('clocked_out');
    expect(computeShiftGrade(state)).toBe('A');
  });
});

describe('dual pressure KPI and streak tool charges', () => {
  it('drains KPI from backlog overflow and missed SLAs until fired', () => {
    const rng = makeSeededRng(7);
    let state = createInitialSimulation('vp', rng);

    const extraTasks: MailTask[] = Array.from({ length: 6 }, (_, i) => ({
      id: `overflow-mail-${i}`,
      app: 'mail',
      from: 'Exec Desk',
      fromRole: 'Director',
      subject: `Urgent Signoff ${i}`,
      incomingBody: 'Need confirmation ASAP.',
      replyTemplate:
        'Confirmed that operations has completed the verification checklist and uploaded the signed summary.',
      importance: 'high',
      createdAtMin: 0,
      dueAtMin: 20 + i * 5,
      status: 'pending',
    }));

    state = {
      ...state,
      tasks: [...state.tasks, ...extraTasks],
      spawnCooldownSec: 9999,
      nextHazardCheckSec: 9999,
    };

    const initialKpi = state.kpiScore;
    const afterFirstTick = tickSimulation(state, 2, rng);
    expect(afterFirstTick.state.kpiScore).toBeLessThan(initialKpi);

    state = afterFirstTick.state;
    let firedReason = '';
    for (let i = 0; i < 120 && state.phase === 'active'; i += 1) {
      const step = tickSimulation(state, 2, rng);
      state = step.state;
      const end = step.events.find((e) => e.kind === 'shift_ended');
      if (end && end.kind === 'shift_ended' && end.outcome === 'fired') {
        firedReason = end.reason;
      }
    }

    expect(state.phase).toBe('fired');
    expect(state.kpiScore).toBe(0);
    expect(getKpiTier(state.kpiScore).id).toBe('terminated');
    expect(firedReason.length).toBeGreaterThan(0);
    expect(computeShiftGrade(state)).toBe('D');
  });

  it('recovers KPI and awards tool charges on clean task streaks', () => {
    const rng = makeSeededRng(11);
    let state = createInitialSimulation('analyst', rng);
    const mails: MailTask[] = Array.from({ length: 5 }, (_, i) => ({
      id: `streak-mail-${i}`,
      app: 'mail',
      from: 'Team Lead',
      fromRole: 'Manager',
      subject: `Check-in ${i}`,
      incomingBody: 'Confirm status.',
      replyTemplate:
        'Confirmed that the deliverables are verified and ready for the afternoon review cycle.',
      importance: 'normal',
      createdAtMin: 0,
      dueAtMin: 120,
      status: 'pending',
    }));

    state = {
      ...state,
      kpiScore: 60,
      tasks: mails,
      tools: {
        dnd: { ...state.tools.dnd, charges: 0, streakProgress: 0 },
        quick_template: { ...state.tools.quick_template, charges: 0, streakProgress: 0 },
      },
    };

    const earnedTools: string[] = [];
    for (const mail of mails) {
      const res = completeMailTask(state, mail.id, {
        wpm: 72,
        charsTyped: mail.replyTemplate.length,
        typos: 0,
      });
      state = res.state;
      for (const ev of res.events) {
        if (ev.kind === 'tool_earned') {
          earnedTools.push(ev.toolId);
        }
      }
    }

    expect(state.kpiScore).toBeGreaterThan(60);
    expect(state.stats.currentStreak).toBe(5);
    expect(state.stats.bestStreak).toBe(5);
    expect(state.tools.dnd.charges).toBe(1);
    expect(state.tools.quick_template.charges).toBe(1);
    expect(earnedTools).toEqual(['dnd', 'quick_template']);
  });
});

describe('mail typing and quick_template tool', () => {
  it('tracks WPM and accuracy and auto-completes the most urgent pending mail', () => {
    const rng = makeSeededRng(19);
    let state = createInitialSimulation('analyst', rng);
    const laterMail: MailTask = {
      id: 'mail-later',
      app: 'mail',
      from: 'Benji Alvarez',
      fromRole: 'SA',
      subject: 'Later email',
      incomingBody: 'No rush.',
      replyTemplate:
        'Hi Benji, we reviewed the sandbox request and approved the standard extension through next Tuesday.',
      importance: 'normal',
      createdAtMin: 0,
      dueAtMin: 90,
      status: 'pending',
    };
    const urgentMail: MailTask = {
      id: 'mail-urgent',
      app: 'mail',
      from: 'Hannah Brooks',
      fromRole: 'VP Sales',
      subject: 'Urgent exec sign-off',
      incomingBody: 'Need this now.',
      replyTemplate:
        'Hi Hannah, implementation confirmed the October go-live date is green across all integration milestones.',
      importance: 'high',
      createdAtMin: 0,
      dueAtMin: 35,
      status: 'pending',
    };

    state = { ...state, tasks: [laterMail, urgentMail] };

    const quickRes = activateTool(state, 'quick_template');
    expect(quickRes.activated).toBe(true);
    expect(quickRes.completedTaskId).toBe('mail-urgent');
    expect(quickRes.state.tools.quick_template.charges).toBe(0);
    expect(
      quickRes.state.tasks.find((t) => t.id === 'mail-urgent')?.status
    ).toBe('completed');
    expect(quickRes.state.stats.totalTypos).toBe(0);

    const manualRes = completeMailTask(quickRes.state, 'mail-later', {
      wpm: 80,
      charsTyped: 100,
      typos: 4,
    });
    expect(manualRes.state.stats.emailsSent).toBe(2);
    expect(manualRes.state.stats.peakWpm).toBe(95);
    expect(computeAverageWpm(manualRes.state.stats)).toBe(88);
    expect(computeAccuracyPct(manualRes.state.stats)).toBeGreaterThan(95);

    const emptyQuick = activateTool(
      {
        ...manualRes.state,
        tools: {
          ...manualRes.state.tools,
          quick_template: { ...manualRes.state.tools.quick_template, charges: 1, cooldownRemainingSec: 0 },
        },
      },
      'quick_template'
    );
    expect(emptyQuick.activated).toBe(false);
  });
});

describe('sheets auditing and normalization', () => {
  it('rejects wrong values, normalizes currency formatting, and completes sheet when all defects fixed', () => {
    const rng = makeSeededRng(23);
    const base = createInitialSimulation('analyst', rng);
    const sheetTask: SheetTask = {
      id: 'sheet-audit-1',
      app: 'sheets',
      fileName: 'Q3_APAC_Summary.xlsx',
      sheetTab: 'APAC_Q3',
      title: 'Q3 APAC Summary',
      columns: [
        { key: 'hub', label: 'Hub', align: 'left' },
        { key: 'rev', label: 'Revenue', align: 'right' },
      ],
      rows: [
        { hub: 'Tokyo', rev: '$185,000' },
        { hub: 'Total', rev: '$462,500' },
      ],
      defects: [
        {
          rowIndex: 1,
          colKey: 'rev',
          currentValue: '$462,500',
          expectedValue: '$482,500',
          formulaHint: '=SUM(B1:B3)',
          issueLabel: 'Total mismatch',
          fixed: false,
        },
      ],
      createdAtMin: 0,
      dueAtMin: 90,
      status: 'pending',
    };

    const state: SimulationState = { ...base, tasks: [sheetTask] };

    const bad = fixSheetCell(state, 'sheet-audit-1', 1, 'rev', '470000');
    expect(bad.accepted).toBe(false);
    expect(bad.completed).toBe(false);

    const good = fixSheetCell(state, 'sheet-audit-1', 1, 'rev', ' 482500.00 ');
    expect(good.accepted).toBe(true);
    expect(good.completed).toBe(true);
    expect(good.state.stats.sheetsAudited).toBe(1);

    const updatedSheet = good.state.tasks.find((t): t is SheetTask => t.id === 'sheet-audit-1');
    expect(updatedSheet?.status).toBe('completed');
    expect(updatedSheet?.rows[1]?.rev).toBe('$482,500');
    expect(updatedSheet?.defects[0]?.fixed).toBe(true);
  });
});

describe('calendar tetris validation', () => {
  it('enforces window bounds, attendee busy slots, and fixed/scheduled overlaps', () => {
    const rng = makeSeededRng(29);
    const base = createInitialSimulation('analyst', rng);
    const invite: CalendarTask = {
      id: 'cal-test-1',
      app: 'calendar',
      organizer: 'Derek Huang',
      title: 'Release Go/No-Go',
      durationSlots: 2,
      earliestSlot: 2,
      latestSlot: 8,
      constraintText: '10:00 AM - 1:00 PM, 60 min',
      attendeeBusySlots: [4],
      createdAtMin: 0,
      dueAtMin: 100,
      status: 'pending',
    };

    const state: SimulationState = { ...base, tasks: [invite] };

    expect(scheduleCalendarTask(state, 'cal-test-1', 1).accepted).toBe(false);
    expect(scheduleCalendarTask(state, 'cal-test-1', 3).accepted).toBe(false);
    expect(scheduleCalendarTask(state, 'cal-test-1', 5).accepted).toBe(false);
    expect(scheduleCalendarTask(state, 'cal-test-1', 6).accepted).toBe(false);

    const accepted = scheduleCalendarTask(state, 'cal-test-1', 2);
    expect(accepted.accepted).toBe(true);
    expect(accepted.state.stats.meetingsScheduled).toBe(1);
    expect(
      accepted.state.calendarEvents.some(
        (e) => e.title === 'Release Go/No-Go' && e.startSlot === 2 && e.durationSlots === 2
      )
    ).toBe(true);

    const secondInvite: CalendarTask = {
      ...invite,
      id: 'cal-test-2',
      title: 'Follow-up Sync',
      durationSlots: 1,
      attendeeBusySlots: [],
    };
    const conflictCheck = scheduleCalendarTask(
      { ...accepted.state, tasks: [...accepted.state.tasks, secondInvite] },
      'cal-test-2',
      2
    );
    expect(conflictCheck.accepted).toBe(false);
  });
});

describe('chat triage, cross-app sheet lookup, and DND tool', () => {
  it('scores optimal, neutral, and blunder triage replies accurately', () => {
    const rng = makeSeededRng(31);
    const base = createInitialSimulation('analyst', rng);
    const tpl = CHAT_TRIAGE_TEMPLATES[0]!;
    const makeChat = (id: string): ChatTask => ({
      id,
      app: 'chat',
      sender: tpl.sender,
      senderRole: tpl.senderRole,
      kind: 'triage',
      message: tpl.message,
      replies: tpl.replies,
      createdAtMin: 0,
      dueAtMin: 80,
      status: 'pending',
    });

    const optimalReply = tpl.replies.find((r) => r.quality === 'optimal')!;
    const neutralReply = tpl.replies.find((r) => r.quality === 'neutral')!;
    const blunderReply = tpl.replies.find((r) => r.quality === 'blunder')!;

    const s1: SimulationState = { ...base, kpiScore: 70, tasks: [makeChat('c1'), makeChat('c2'), makeChat('c3')] };
    const rOpt = resolveChatTriage(s1, 'c1', optimalReply.id);
    expect(rOpt.accepted).toBe(true);
    expect(rOpt.quality).toBe('optimal');
    expect(rOpt.state.kpiScore).toBeGreaterThan(70);
    expect(rOpt.state.stats.currentStreak).toBe(1);

    const rNeu = resolveChatTriage(rOpt.state, 'c2', neutralReply.id);
    expect(rNeu.accepted).toBe(true);
    expect(rNeu.state.kpiScore).toBeGreaterThan(rOpt.state.kpiScore);
    expect(rNeu.state.stats.currentStreak).toBe(1);

    const rBlu = resolveChatTriage(rNeu.state, 'c3', blunderReply.id);
    expect(rBlu.accepted).toBe(true);
    expect(rBlu.state.kpiScore).toBeLessThan(rNeu.state.kpiScore);
    expect(rBlu.state.stats.currentStreak).toBe(0);
  });

  it('verifies cross-app sheet lookup and blocks non-urgent chat spawns during DND', () => {
    const rng = makeSeededRng(37);
    let state = createInitialSimulation('analyst', rng);
    const crossChat: ChatTask = {
      id: 'chat-xapp-1',
      app: 'chat',
      sender: 'Elena Morales',
      senderRole: 'Finance Controller',
      kind: 'cross_app',
      message: 'Confirm Q3 Grand Total Revenue from Q3_Revenue_Rollup.xlsx',
      expectedValue: '$977,000',
      sourceSheetName: 'Q3_Revenue_Rollup.xlsx',
      sourceMetricLabel: 'Q3 Grand Total Revenue',
      createdAtMin: 0,
      dueAtMin: 80,
      status: 'pending',
    };
    state = { ...state, tasks: [crossChat] };

    expect(resolveChatCrossApp(state, 'chat-xapp-1', '$900,000').accepted).toBe(false);
    const ok = resolveChatCrossApp(state, 'chat-xapp-1', '977000');
    expect(ok.accepted).toBe(true);
    expect(ok.state.stats.crossAppResolved).toBe(1);

    const dndRes = activateTool(ok.state, 'dnd');
    expect(dndRes.activated).toBe(true);
    expect(dndRes.state.tools.dnd.activeRemainingSec).toBe(30);

    let dndState: SimulationState = { ...dndRes.state, tasks: [], spawnCooldownSec: 0.1 };
    const highRollRng = () => 0.99;
    for (let i = 0; i < 6; i += 1) {
      const step = tickSimulation({ ...dndState, spawnCooldownSec: 0.1 }, 1, highRollRng);
      dndState = step.state;
    }

    const spawnedChats = dndState.tasks.filter((t) => t.app === 'chat');
    expect(spawnedChats.length).toBe(0);
  });
});

describe('day 1 intern onboarding flow', () => {
  it('progresses mail_intro -> sheets_intro -> calendar_intro -> chat_intro -> done', () => {
    const rng = makeSeededRng(53);
    let state = createInitialSimulation('intern', rng);
    expect(state.onboardingStep).toBe('mail_intro');
    expect(getUnreadCounts(state).mail).toBe(1);
    expect(getPendingTaskCount(state)).toBe(1);

    const idleStep = tickSimulation(state, 5, rng);
    state = idleStep.state;
    expect(getPendingTaskCount(state)).toBe(1);

    const mailTask = state.tasks.find((t): t is MailTask => t.app === 'mail')!;
    const afterMail = completeMailTask(state, mailTask.id, {
      wpm: 64,
      charsTyped: mailTask.replyTemplate.length,
      typos: 0,
    });
    state = afterMail.state;
    expect(state.onboardingStep).toBe('sheets_intro');
    expect(getUnreadCounts(state).sheets).toBe(1);

    const sheetTask = state.tasks.find((t): t is SheetTask => t.app === 'sheets')!;
    const defect = sheetTask.defects[0]!;
    const afterSheet = fixSheetCell(
      state,
      sheetTask.id,
      defect.rowIndex,
      defect.colKey,
      '482500'
    );
    expect(afterSheet.completed).toBe(true);
    state = afterSheet.state;
    expect(state.onboardingStep).toBe('calendar_intro');
    expect(getUnreadCounts(state).calendar).toBe(1);

    const calTask = state.tasks.find((t): t is CalendarTask => t.app === 'calendar')!;
    const afterCal = scheduleCalendarTask(state, calTask.id, 2);
    expect(afterCal.accepted).toBe(true);
    state = afterCal.state;
    expect(state.onboardingStep).toBe('chat_intro');
    expect(getUnreadCounts(state).chat).toBe(1);

    const chatTask = state.tasks.find((t): t is ChatTask => t.app === 'chat')!;
    const afterChat = resolveChatCrossApp(state, chatTask.id, '$482,500');
    expect(afterChat.accepted).toBe(true);
    state = afterChat.state;
    expect(state.onboardingStep).toBe('done');
    expect(state.stats.tasksCompleted).toBe(4);
    expect(state.stats.crossAppResolved).toBe(1);
  });
});

describe('windows update hazard countdown and postponement', () => {
  it('postpones an active hazard cleanly and penalizes KPI on expiration', () => {
    const rng = makeSeededRng(71);
    const base = createInitialSimulation('analyst', rng);
    const withHazard: SimulationState = {
      ...base,
      tasks: [],
      spawnCooldownSec: 9999,
      nextHazardCheckSec: 9999,
      kpiScore: 70,
      hazard: { kind: 'windows_update', secondsLeft: 10, postponedCount: 0 },
    };

    const ticked = tickSimulation(withHazard, 4, rng);
    expect(ticked.state.hazard.kind).toBe('windows_update');
    if (ticked.state.hazard.kind === 'windows_update') {
      expect(ticked.state.hazard.secondsLeft).toBe(6);
    }

    const postponed = postponeHazard(ticked.state);
    expect(postponed.postponed).toBe(true);
    expect(postponed.state.hazard.kind).toBe('none');
    expect(postponed.state.stats.hazardsPostponed).toBe(1);
    expect(postponed.state.kpiScore).toBeGreaterThan(70);

    let expiring = withHazard;
    const expiryEvents: SimulationState['hazard']['kind'][] = [];
    let sawHazardExpired = false;
    for (let i = 0; i < 3; i += 1) {
      const step = tickSimulation(expiring, 4, rng);
      expiring = step.state;
      expiryEvents.push(expiring.hazard.kind);
      if (step.events.some((e) => e.kind === 'hazard_expired')) {
        sawHazardExpired = true;
      }
    }
    expect(sawHazardExpired).toBe(true);
    expect(expiryEvents.at(-1)).toBe('none');
    expect(expiring.hazard.kind).toBe('none');
    expect(expiring.kpiScore).toBeLessThan(70);
  });
});
