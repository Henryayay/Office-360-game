import { describe, expect, it } from 'vitest';
import {
  CALENDAR_DAYS,
  CALENDAR_DAY_LABELS,
  CALENDAR_HOURS,
  DIFFICULTY_CONFIG,
  INITIAL_KPI_SCORE,
  POLYOMINO_SHAPES,
  SHIFT_DURATION_MINUTES,
  SHIFT_MODIFIER_CONFIG,
  SLIDE_CANVAS_HEIGHT,
  SLIDE_CANVAS_WIDTH,
  SLIDE_SNAP_TOLERANCE_PX,
  formatHourRow,
  rotateShapeCells,
  type CalendarTask,
  type ChatTask,
  type MailTask,
  type SheetTask,
  type SimulationState,
  type SlideTask,
} from '../domain/types';
import {
  CALENDAR_TEMPLATES,
  CHAT_TRIAGE_TEMPLATES,
  DEFAULT_NOTEPAD_TEXT,
  MAIL_TEMPLATES,
  ONBOARDING_NOTEPAD_TEXT,
  SHEET_TEMPLATES,
  SLIDE_TEMPLATES,
} from './contentBank';
import {
  activateTool,
  completeMailTask,
  computeAccuracyPct,
  computeAverageWpm,
  computeShiftGrade,
  createEmptyCalendarBoard,
  createInitialCalendarBoard,
  createInitialSimulation,
  fixSheetCell,
  flagSheetAnomaly,
  formatShiftTime,
  getKpiTier,
  getPendingTaskCount,
  getUnreadCounts,
  getWorkdayPeriod,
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
  validateCalendarPiecePlacement,
} from './simulation';

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe('content bank invariants and rebalanced config', () => {
  it('provides rich varied mail, sheet, calendar, and chat templates with safe notepad copy', () => {
    const quickMails = MAIL_TEMPLATES.filter((m) => m.mailKind === 'quick');
    const standardMails = MAIL_TEMPLATES.filter((m) => m.mailKind === 'standard');
    const phishingMails = MAIL_TEMPLATES.filter((m) => m.mailKind === 'phishing');

    expect(quickMails.length).toBeGreaterThanOrEqual(6);
    expect(standardMails.length).toBeGreaterThanOrEqual(10);
    expect(phishingMails.length).toBeGreaterThanOrEqual(6);

    for (const mail of quickMails) {
      expect(mail.replyTemplate.length).toBeGreaterThanOrEqual(38);
      expect(mail.replyTemplate.length).toBeLessThanOrEqual(68);
      expect(mail.senderDomain).toBe('northstar.com');
    }

    for (const mail of standardMails) {
      expect(mail.replyTemplate.length).toBeGreaterThanOrEqual(72);
      expect(mail.replyTemplate.length).toBeLessThanOrEqual(112);
      expect(mail.senderDomain).toBe('northstar.com');
    }

    for (const mail of phishingMails) {
      expect(mail.senderDomain).not.toBe('northstar.com');
      expect((mail.phishingClues ?? []).length).toBeGreaterThan(0);
    }

    expect(SHEET_TEMPLATES.length).toBeGreaterThanOrEqual(12);
    const auditKinds = new Set(SHEET_TEMPLATES.flatMap((s) => s.defects.map((d) => d.auditKind)));
    expect(auditKinds.has('value_fix')).toBe(true);
    expect(auditKinds.has('formula_pick')).toBe(true);
    expect(auditKinds.has('flag_anomaly')).toBe(true);

    const initialBoard = createInitialCalendarBoard();
    expect(CALENDAR_TEMPLATES.length).toBeGreaterThanOrEqual(12);
    for (const cal of CALENDAR_TEMPLATES) {
      let fitsSomewhere = false;
      for (const rot of [0, 1, 2, 3] as const) {
        for (let row = 0; row < CALENDAR_HOURS && !fitsSomewhere; row += 1) {
          for (let col = 0; col < CALENDAR_DAYS && !fitsSomewhere; col += 1) {
            if (
              validateCalendarPiecePlacement(
                initialBoard,
                {
                  shapeId: cal.shapeId,
                  rotation: rot,
                  allowedDays: cal.allowedDays,
                  allowedHours: cal.allowedHours,
                },
                col,
                row,
                rot
              ).valid
            ) {
              fitsSomewhere = true;
            }
          }
        }
      }
      expect(fitsSomewhere).toBe(true);
    }

    expect(CHAT_TRIAGE_TEMPLATES.length).toBeGreaterThanOrEqual(14);
    for (const chat of CHAT_TRIAGE_TEMPLATES) {
      const qualities = new Set(chat.replies.map((r) => r.quality));
      expect(qualities.has('optimal')).toBe(true);
      expect(qualities.has('neutral')).toBe(true);
      expect(qualities.has('blunder')).toBe(true);
    }

    expect(SLIDE_TEMPLATES.length).toBe(12);
    expect(SLIDE_TEMPLATES.filter((s) => s.issueKind === 'align_element').length).toBe(4);
    expect(SLIDE_TEMPLATES.filter((s) => s.issueKind === 'insert_chart').length).toBe(4);
    expect(SLIDE_TEMPLATES.filter((s) => s.issueKind === 'fix_typo').length).toBe(4);

    for (const slide of SLIDE_TEMPLATES) {
      const interactive = slide.elements.filter((el) => el.interactive);
      expect(interactive.length).toBeGreaterThanOrEqual(1);
      for (const el of slide.elements) {
        expect(el.x).toBeGreaterThanOrEqual(0);
        expect(el.y).toBeGreaterThanOrEqual(0);
        expect(el.x + el.width).toBeLessThanOrEqual(SLIDE_CANVAS_WIDTH);
        expect(el.y + el.height).toBeLessThanOrEqual(SLIDE_CANVAS_HEIGHT);
        if (el.issueKind === 'align_element') {
          expect(typeof el.targetX).toBe('number');
          expect(typeof el.targetY).toBe('number');
          expect(
            Math.abs(el.x - el.targetX!) > SLIDE_SNAP_TOLERANCE_PX ||
              Math.abs(el.y - el.targetY!) > SLIDE_SNAP_TOLERANCE_PX
          ).toBe(true);
        }
        if (el.issueKind === 'insert_chart') {
          expect(el.chartOptions?.length).toBe(3);
          expect(el.chartOptions?.filter((o) => o.correct).length).toBe(1);
        }
        if (el.issueKind === 'fix_typo') {
          expect(el.typoWord).toBeTruthy();
          expect(el.correctWord).toBeTruthy();
          expect(el.bodyText).toContain(el.typoWord!);
        }
      }
    }

    expect(ONBOARDING_NOTEPAD_TEXT).toContain('Ctrl+1');
    expect(ONBOARDING_NOTEPAD_TEXT).toContain('Mail 365');
    expect(ONBOARDING_NOTEPAD_TEXT).toContain('Sheets 365');
    expect(ONBOARDING_NOTEPAD_TEXT).toContain('WorkChat');
    expect(ONBOARDING_NOTEPAD_TEXT).toContain('Slides 365');
    expect(ONBOARDING_NOTEPAD_TEXT).toContain('Ctrl+1..7');
    expect(ONBOARDING_NOTEPAD_TEXT).not.toContain('OUTLOOK');
    expect(ONBOARDING_NOTEPAD_TEXT).not.toContain('EXCEL');
    expect(DEFAULT_NOTEPAD_TEXT).toContain('Ctrl+1..7');
    expect(DEFAULT_NOTEPAD_TEXT).toContain('Slides 365');
    expect(DEFAULT_NOTEPAD_TEXT).toContain('Report Phish');
  });

  it('uses rebalanced difficulty tuning and starting KPI and tool charges', () => {
    expect(INITIAL_KPI_SCORE).toBe(85);
    expect(DIFFICULTY_CONFIG.intern.shiftRealSeconds).toBe(720);
    expect(DIFFICULTY_CONFIG.intern.baseSpawnIntervalSec).toBe(28);
    expect(DIFFICULTY_CONFIG.intern.slaMultiplier).toBe(1.65);
    expect(DIFFICULTY_CONFIG.analyst.baseSpawnIntervalSec).toBe(22);
    expect(DIFFICULTY_CONFIG.manager.backlogThreshold).toBe(5);
    expect(DIFFICULTY_CONFIG.vp.kpiDrainPerOverflowTaskPerSec).toBe(0.78);

    const internSim = createInitialSimulation('intern', makeSeededRng(1));
    const managerSim = createInitialSimulation('manager', makeSeededRng(2));
    expect(internSim.kpiScore).toBe(85);
    expect(internSim.tools.dnd.charges).toBe(1);
    expect(internSim.tools.dnd.streakNeeded).toBe(3);
    expect(internSim.tools.quick_template.charges).toBe(2);
    expect(internSim.tools.quick_template.streakNeeded).toBe(4);
    expect(managerSim.tools.quick_template.charges).toBe(1);
  });
});

describe('clock progression and workday periods', () => {
  it('formats shift times and calendar hour rows and reaches clocked_out at 5:00 PM', () => {
    expect(formatShiftTime(0)).toBe('9:00 AM');
    expect(formatShiftTime(180)).toBe('12:00 PM');
    expect(formatShiftTime(215)).toBe('12:35 PM');
    expect(formatShiftTime(480)).toBe('5:00 PM');

    expect(CALENDAR_DAY_LABELS).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
    expect(formatHourRow(0)).toBe('9:00 AM');
    expect(formatHourRow(3)).toBe('12:00 PM');
    expect(formatHourRow(7)).toBe('4:00 PM');
    expect(formatHourRow(8)).toBe('5:00 PM');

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
      scheduledSurprises: [],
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

describe('dual pressure KPI, onboarding SLA pause, and faster streak charges', () => {
  it('drains KPI from overflow and missed SLAs until fired on VP difficulty', () => {
    const rng = makeSeededRng(7);
    let state = createInitialSimulation('vp', rng);

    const extraTasks: MailTask[] = Array.from({ length: 7 }, (_, i) => ({
      id: `overflow-mail-${i}`,
      app: 'mail',
      mailKind: 'standard',
      from: 'Exec Desk',
      fromRole: 'Director',
      senderDomain: 'northstar.com',
      subject: `Urgent Signoff ${i}`,
      incomingBody: 'Need confirmation ASAP.',
      replyTemplate:
        'Confirmed that operations completed the verification checklist and uploaded the signed summary.',
      importance: 'high',
      createdAtMin: 0,
      dueAtMin: 18 + i * 5,
      status: 'pending',
    }));

    state = {
      ...state,
      tasks: [...state.tasks, ...extraTasks],
      scheduledSurprises: [],
      spawnCooldownSec: 9999,
      nextHazardCheckSec: 9999,
    };

    const initialKpi = state.kpiScore;
    const afterFirstTick = tickSimulation(state, 2, rng);
    expect(afterFirstTick.state.kpiScore).toBeLessThan(initialKpi);

    state = afterFirstTick.state;
    let firedReason = '';
    for (let i = 0; i < 160 && state.phase === 'active'; i += 1) {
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

  it('never expires onboarding tasks while onboardingStep is active', () => {
    const rng = makeSeededRng(9);
    let state = createInitialSimulation('intern', rng);
    expect(state.onboardingStep).toBe('mail_intro');
    const initialKpi = state.kpiScore;

    for (let i = 0; i < 60; i += 1) {
      const step = tickSimulation(state, 5, rng);
      state = step.state;
    }

    expect(state.shiftMinutes).toBeGreaterThan(150);
    expect(state.kpiScore).toBe(initialKpi);
    expect(state.stats.tasksMissed).toBe(0);
    expect(state.tasks[0]?.status).toBe('pending');
  });

  it('awards dnd at streak 3 and quick_template at streak 4 while recovering KPI', () => {
    const rng = makeSeededRng(11);
    let state = createInitialSimulation('analyst', rng);
    const mails: MailTask[] = Array.from({ length: 4 }, (_, i) => ({
      id: `streak-mail-${i}`,
      app: 'mail',
      mailKind: 'quick',
      from: 'Team Lead',
      fromRole: 'Manager',
      senderDomain: 'northstar.com',
      subject: `Check-in ${i}`,
      incomingBody: 'Confirm status.',
      replyTemplate: 'Confirmed, deliverables are verified and ready for review.',
      importance: 'normal',
      createdAtMin: 0,
      dueAtMin: 120,
      status: 'pending',
    }));

    state = {
      ...state,
      kpiScore: 55,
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

    expect(state.kpiScore).toBeGreaterThan(75);
    expect(state.stats.currentStreak).toBe(4);
    expect(state.tools.dnd.charges).toBe(1);
    expect(state.tools.quick_template.charges).toBe(1);
    expect(earnedTools).toEqual(['dnd', 'quick_template']);
  });
});

describe('mail variety, phishing traps, and quick_template safety', () => {
  it('rewards reporting phishing, penalizes replying to phishing, warns on false positives, and skips phishing on quick_template', () => {
    const rng = makeSeededRng(19);
    let state = createInitialSimulation('analyst', rng);

    const phishMail: MailTask = {
      id: 'mail-phish-1',
      app: 'mail',
      mailKind: 'phishing',
      from: 'David Park (CEO)',
      fromRole: 'Executive Office',
      senderDomain: 'ceo-giftcards-now.org',
      subject: 'Need 6 Apple Gift Cards ASAP',
      incomingBody: 'Buy gift cards and send PINs.',
      replyTemplate: 'Heading out to grab the gift cards right now.',
      phishingClues: ['Spoof domain ceo-giftcards-now.org'],
      importance: 'high',
      createdAtMin: 0,
      dueAtMin: 25,
      status: 'pending',
    };

    const phishMail2: MailTask = {
      ...phishMail,
      id: 'mail-phish-2',
      subject: 'Verify MFA Code Now',
    };

    const legitMail: MailTask = {
      id: 'mail-legit-1',
      app: 'mail',
      mailKind: 'quick',
      from: 'Benji Alvarez',
      fromRole: 'SA',
      senderDomain: 'northstar.com',
      subject: 'Sandbox extension?',
      incomingBody: 'Can we extend 14 days?',
      replyTemplate: 'Approved for a 14-day no-cost sandbox extension.',
      importance: 'normal',
      createdAtMin: 0,
      dueAtMin: 90,
      status: 'pending',
    };

    state = { ...state, kpiScore: 70, tasks: [phishMail, phishMail2, legitMail] };

    const falseReport = reportMailPhishing(state, 'mail-legit-1');
    expect(falseReport.accepted).toBe(false);
    expect(falseReport.wasPhishing).toBe(false);
    expect(falseReport.reason).toContain('legitimate');
    expect(falseReport.state.kpiScore).toBe(67);
    expect(
      falseReport.state.tasks.find((t) => t.id === 'mail-legit-1')?.status
    ).toBe('pending');

    const quickRes = activateTool(falseReport.state, 'quick_template');
    expect(quickRes.activated).toBe(true);
    expect(quickRes.completedTaskId).toBe('mail-legit-1');
    expect(
      quickRes.state.tasks.find((t) => t.id === 'mail-phish-1')?.status
    ).toBe('pending');

    const caught = reportMailPhishing(quickRes.state, 'mail-phish-1');
    expect(caught.accepted).toBe(true);
    expect(caught.wasPhishing).toBe(true);
    expect(caught.state.stats.phishingCaught).toBe(1);
    expect(caught.state.stats.currentStreak).toBe(2);
    expect(caught.events.some((e) => e.kind === 'phishing_caught')).toBe(true);
    expect(caught.state.kpiScore).toBeGreaterThan(quickRes.state.kpiScore);

    const kpiBeforeBlunder = caught.state.kpiScore;
    const fellForTrap = completeMailTask(caught.state, 'mail-phish-2', {
      wpm: 80,
      charsTyped: 45,
      typos: 0,
    });
    expect(fellForTrap.events.some((e) => e.kind === 'phishing_failed')).toBe(true);
    expect(fellForTrap.state.kpiScore).toBe(kpiBeforeBlunder - 6);
    expect(fellForTrap.state.stats.currentStreak).toBe(0);
    expect(
      fellForTrap.state.tasks.find((t) => t.id === 'mail-phish-2')?.status
    ).toBe('missed');
  });

  it('tracks WPM and typing accuracy on legitimate emails', () => {
    const base = createInitialSimulation('analyst', makeSeededRng(21));
    const mail: MailTask = {
      id: 'mail-wpm-1',
      app: 'mail',
      mailKind: 'standard',
      from: 'Elena Morales',
      fromRole: 'Finance',
      senderDomain: 'northstar.com',
      subject: 'Invoice sign-off',
      incomingBody: 'Confirm deliverables.',
      replyTemplate:
        'Hi Elena, CloudRoute passed QA review. You are cleared to release invoice #44821.',
      importance: 'high',
      createdAtMin: 0,
      dueAtMin: 80,
      status: 'pending',
    };
    const res = completeMailTask({ ...base, tasks: [mail] }, mail.id, {
      wpm: 84,
      charsTyped: 100,
      typos: 2,
    });
    expect(res.state.stats.emailsSent).toBe(1);
    expect(res.state.stats.peakWpm).toBe(84);
    expect(computeAverageWpm(res.state.stats)).toBe(84);
    expect(computeAccuracyPct(res.state.stats)).toBe(98);
  });
});

describe('sheets auditing across value_fix, formula_pick, and flag_anomaly', () => {
  it('validates all three audit kinds and updates cells cleanly', () => {
    const base = createInitialSimulation('analyst', makeSeededRng(23));

    const valueSheet: SheetTask = {
      id: 'sheet-val',
      app: 'sheets',
      fileName: 'Q3_APAC.xlsx',
      sheetTab: 'Summary',
      title: 'Value Fix Test',
      columns: [
        { key: 'hub', label: 'Hub', align: 'left' },
        { key: 'rev', label: 'Revenue', align: 'right' },
      ],
      rows: [{ hub: 'Total', rev: '$462,500' }],
      defects: [
        {
          rowIndex: 0,
          colKey: 'rev',
          auditKind: 'value_fix',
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

    const formulaSheet: SheetTask = {
      id: 'sheet-formula',
      app: 'sheets',
      fileName: 'Cloud_Spend.xlsx',
      sheetTab: 'Infra',
      title: 'Formula Pick Test',
      columns: [
        { key: 'item', label: 'Item', align: 'left' },
        { key: 'actual', label: 'Actual', align: 'right' },
      ],
      rows: [{ item: 'Total', actual: '#REF!' }],
      defects: [
        {
          rowIndex: 0,
          colKey: 'actual',
          auditKind: 'formula_pick',
          currentValue: '#REF!',
          expectedValue: '=SUM(C1:C3)',
          formulaChoices: ['=SUM(C1:C3)', '=AVERAGE(C1:C3)', '=MAX(C1:C3)'],
          resolvedDisplayValue: '$86,800',
          formulaHint: 'Sum actuals',
          issueLabel: '#REF! formula',
          fixed: false,
        },
      ],
      createdAtMin: 0,
      dueAtMin: 90,
      status: 'pending',
    };

    const anomalySheet: SheetTask = {
      id: 'sheet-anomaly',
      app: 'sheets',
      fileName: 'Expenses.xlsx',
      sheetTab: 'Claims',
      title: 'Anomaly Audit Test',
      columns: [
        { key: 'desc', label: 'Desc', align: 'left' },
        { key: 'amount', label: 'Amount', align: 'right' },
      ],
      rows: [{ desc: 'Private Yacht Espresso', amount: '$14,900' }],
      defects: [
        {
          rowIndex: 0,
          colKey: 'amount',
          auditKind: 'flag_anomaly',
          currentValue: '$14,900',
          expectedValue: '$0 (Flagged)',
          resolvedDisplayValue: '$0 (Flagged)',
          formulaHint: 'Flag luxury anomaly',
          issueLabel: 'Unauthorized charge',
          fixed: false,
        },
      ],
      createdAtMin: 0,
      dueAtMin: 90,
      status: 'pending',
    };

    let state: SimulationState = {
      ...base,
      tasks: [valueSheet, formulaSheet, anomalySheet],
    };

    expect(fixSheetCell(state, 'sheet-val', 0, 'rev', '470000').accepted).toBe(false);
    const valRes = fixSheetCell(state, 'sheet-val', 0, 'rev', ' 482500.00 ');
    expect(valRes.accepted).toBe(true);
    expect(valRes.completed).toBe(true);
    state = valRes.state;

    expect(fixSheetCell(state, 'sheet-formula', 0, 'actual', '=AVERAGE(C1:C3)').accepted).toBe(
      false
    );
    const formRes = fixSheetCell(state, 'sheet-formula', 0, 'actual', ' =sum( c1:c3 ) ');
    expect(formRes.accepted).toBe(true);
    expect(formRes.completed).toBe(true);
    const fixedFormulaTask = formRes.state.tasks.find(
      (t): t is SheetTask => t.id === 'sheet-formula'
    );
    expect(fixedFormulaTask?.rows[0]?.actual).toBe('$86,800');
    state = formRes.state;

    const flagRes = flagSheetAnomaly(state, 'sheet-anomaly', 0, 'amount');
    expect(flagRes.accepted).toBe(true);
    expect(flagRes.completed).toBe(true);
    const flaggedTask = flagRes.state.tasks.find(
      (t): t is SheetTask => t.id === 'sheet-anomaly'
    );
    expect(flaggedTask?.rows[0]?.amount).toBe('$0 (Flagged)');
    expect(flagRes.state.stats.sheetsAudited).toBe(3);
  });
});

describe('calendar tetris 5x8 weekly spatial puzzle', () => {
  it('rotates polyominoes clockwise and normalizes origin to (0,0)', () => {
    const l0 = rotateShapeCells(POLYOMINO_SHAPES.L, 0);
    const l1 = rotateShapeCells(POLYOMINO_SHAPES.L, 1);
    const l2 = rotateShapeCells(POLYOMINO_SHAPES.L, 2);
    const l3 = rotateShapeCells(POLYOMINO_SHAPES.L, 3);

    expect(l0).toEqual([
      { col: 0, row: 0 },
      { col: 0, row: 1 },
      { col: 0, row: 2 },
      { col: 1, row: 2 },
    ]);
    expect(l1).toEqual([
      { col: 0, row: 0 },
      { col: 1, row: 0 },
      { col: 2, row: 0 },
      { col: 0, row: 1 },
    ]);
    expect(l2).toEqual([
      { col: 0, row: 0 },
      { col: 1, row: 0 },
      { col: 1, row: 1 },
      { col: 1, row: 2 },
    ]);
    expect(l3).toEqual([
      { col: 2, row: 0 },
      { col: 0, row: 1 },
      { col: 1, row: 1 },
      { col: 2, row: 1 },
    ]);

    const d2Horiz = rotateShapeCells(POLYOMINO_SHAPES.D2, 1);
    expect(d2Horiz).toEqual([
      { col: 0, row: 0 },
      { col: 1, row: 0 },
    ]);
  });

  it('enforces grid bounds, overlap, and allowedDays/allowedHours constraints', () => {
    const board = createEmptyCalendarBoard();
    board[0]![0] = {
      id: 'fixed-0',
      title: 'Standup',
      organizer: 'Henry Wong',
      color: 'slate',
      fixed: true,
      groupId: 'fixed-0',
    };

    const restrictedPiece: CalendarTask = {
      id: 'cal-restricted',
      app: 'calendar',
      organizer: 'Hannah',
      title: 'Morning Roadshow',
      shapeId: 'D2',
      color: 'amber',
      rotation: 1,
      constraintLabel: 'Mon–Wed Morning',
      allowedDays: [0, 1, 2],
      allowedHours: [0, 1, 2, 3],
      createdAtMin: 0,
      dueAtMin: 120,
      status: 'pending',
    };

    expect(validateCalendarPiecePlacement(board, restrictedPiece, 0, 0).valid).toBe(false);
    expect(validateCalendarPiecePlacement(board, restrictedPiece, 4, 0).valid).toBe(false);
    expect(validateCalendarPiecePlacement(board, restrictedPiece, 2, 1).valid).toBe(false);
    expect(validateCalendarPiecePlacement(board, restrictedPiece, 0, 4).valid).toBe(false);
    expect(validateCalendarPiecePlacement(board, restrictedPiece, 1, 1).valid).toBe(true);
  });

  it('clears full rows (5 days), full columns (8 hours), and multi-line combos including fixed cells', () => {
    const base = createInitialSimulation('analyst', makeSeededRng(29));

    const rowBoard = createEmptyCalendarBoard();
    rowBoard[2]![0] = {
      id: 'f-row',
      title: 'Fixed Sync',
      organizer: 'Ops',
      color: 'slate',
      fixed: true,
      groupId: 'f-row',
    };
    rowBoard[2]![1] = {
      id: 'b-1',
      title: 'Block',
      organizer: 'Ops',
      color: 'blue',
      fixed: false,
      groupId: 'b-1',
    };

    const rowFinisher: CalendarTask = {
      id: 'cal-row-clear',
      app: 'calendar',
      organizer: 'Derek',
      title: '3-Day Horizontal Sprint',
      shapeId: 'I3',
      color: 'teal',
      rotation: 1,
      constraintLabel: 'Any open slot',
      createdAtMin: 0,
      dueAtMin: 100,
      status: 'pending',
    };

    const rowState: SimulationState = {
      ...base,
      kpiScore: 70,
      calendarBoard: rowBoard,
      tasks: [rowFinisher],
    };

    const preview = validateCalendarPiecePlacement(rowBoard, rowFinisher, 2, 2);
    expect(preview.valid).toBe(true);
    expect(preview.clearedRows).toEqual([2]);
    expect(preview.clearedCols).toEqual([]);

    const rowRes = placeCalendarPiece(rowState, 'cal-row-clear', 2, 2);
    expect(rowRes.accepted).toBe(true);
    expect(rowRes.linesCleared).toBe(1);
    expect(rowRes.clearedRows).toEqual([2]);
    expect(rowRes.state.calendarBoard[2]!.every((cell) => cell === null)).toBe(true);
    expect(rowRes.state.stats.calendarLinesCleared).toBe(1);
    expect(rowRes.state.kpiScore).toBe(80.5);
    expect(rowRes.events.some((e) => e.kind === 'calendar_lines_cleared')).toBe(true);

    const comboBoard = createEmptyCalendarBoard();
    for (let c = 0; c < CALENDAR_DAYS; c += 1) {
      if (c !== 4) {
        comboBoard[0]![c] = {
          id: `r0-${c}`,
          title: 'Row Fill',
          organizer: 'Ops',
          color: 'indigo',
          fixed: false,
          groupId: 'rf',
        };
      }
    }
    for (let r = 2; r < CALENDAR_HOURS; r += 1) {
      comboBoard[r]![4] = {
        id: `c4-${r}`,
        title: 'Col Fill',
        organizer: 'Ops',
        color: 'emerald',
        fixed: r === 7,
        groupId: 'cf',
      };
    }

    const comboFinisher: CalendarTask = {
      id: 'cal-combo',
      app: 'calendar',
      organizer: 'Elena',
      title: 'Friday Morning Closer',
      shapeId: 'D2',
      color: 'amber',
      rotation: 0,
      constraintLabel: 'Any open slot',
      createdAtMin: 0,
      dueAtMin: 100,
      status: 'pending',
    };

    const comboState: SimulationState = {
      ...base,
      kpiScore: 60,
      calendarBoard: comboBoard,
      tasks: [comboFinisher],
    };

    const comboRes = placeCalendarPiece(comboState, 'cal-combo', 4, 0);
    expect(comboRes.accepted).toBe(true);
    expect(comboRes.linesCleared).toBe(2);
    expect(comboRes.clearedRows).toEqual([0]);
    expect(comboRes.clearedCols).toEqual([4]);
    expect(comboRes.state.calendarBoard[0]!.every((c) => c === null)).toBe(true);
    for (let r = 0; r < CALENDAR_HOURS; r += 1) {
      expect(comboRes.state.calendarBoard[r]![4]).toBeNull();
    }
    expect(comboRes.state.stats.calendarLinesCleared).toBe(2);
    expect(comboRes.state.kpiScore).toBe(75.5);
    const clearEv = comboRes.events.find((e) => e.kind === 'calendar_lines_cleared');
    expect(clearEv && clearEv.kind === 'calendar_lines_cleared' ? clearEv.bonusPoints : 0).toBe(
      650
    );
  });

  it('supports rotateCalendarTask and Tentative Hold with one-time SLA boost', () => {
    const base = createInitialSimulation('analyst', makeSeededRng(33));
    const piece: CalendarTask = {
      id: 'cal-hold-1',
      app: 'calendar',
      organizer: 'Samir',
      title: 'Architecture Review',
      shapeId: 'T',
      color: 'teal',
      rotation: 0,
      constraintLabel: 'Any open slot',
      createdAtMin: 10,
      dueAtMin: 90,
      status: 'pending',
    };
    const state: SimulationState = { ...base, tasks: [piece] };

    const rotated = rotateCalendarTask(state, 'cal-hold-1');
    const rotTask = rotated.state.tasks.find((t): t is CalendarTask => t.id === 'cal-hold-1');
    expect(rotTask?.rotation).toBe(1);

    const held = toggleHoldCalendarTask(rotated.state, 'cal-hold-1');
    expect(held.changed).toBe(true);
    expect(held.heldTaskId).toBe('cal-hold-1');
    const heldTask = held.state.tasks.find((t): t is CalendarTask => t.id === 'cal-hold-1');
    expect(heldTask?.dueAtMin).toBe(105);
    expect(heldTask?.holdBonusUsed).toBe(true);

    const unheld = toggleHoldCalendarTask(held.state, 'cal-hold-1');
    expect(unheld.heldTaskId).toBeNull();

    const reheld = toggleHoldCalendarTask(unheld.state, 'cal-hold-1');
    const reheldTask = reheld.state.tasks.find((t): t is CalendarTask => t.id === 'cal-hold-1');
    expect(reheldTask?.dueAtMin).toBe(105);
  });

  it('auto-archives the fullest day column if board is crowded and blocks a pending piece', () => {
    const base = createInitialSimulation('analyst', makeSeededRng(34));
    const crowdedBoard = createEmptyCalendarBoard();
    const openColsByRow = [4, 2, 0, 3, 1, 4, 2, 0];
    for (let r = 0; r < CALENDAR_HOURS; r += 1) {
      for (let c = 0; c < CALENDAR_DAYS; c += 1) {
        const isD2Slot = r === 0 && (c === 0 || c === 1);
        const isStaggeredGap = openColsByRow[r] === c;
        if (!isD2Slot && !isStaggeredGap) {
          crowdedBoard[r]![c] = {
            id: `fill-${r}-${c}`,
            title: 'Busy',
            organizer: 'Ops',
            color: 'slate',
            fixed: false,
            groupId: 'fill',
          };
        }
      }
    }

    const placer: CalendarTask = {
      id: 'cal-place-crowded',
      app: 'calendar',
      organizer: 'Rachel',
      title: 'Quick Pair',
      shapeId: 'D2',
      color: 'blue',
      rotation: 1,
      constraintLabel: 'Any open slot',
      createdAtMin: 0,
      dueAtMin: 120,
      status: 'pending',
    };
    const blockedO: CalendarTask = {
      id: 'cal-blocked-o',
      app: 'calendar',
      organizer: 'Elena',
      title: '2x2 Block',
      shapeId: 'O',
      color: 'emerald',
      rotation: 0,
      constraintLabel: 'Any open slot',
      createdAtMin: 0,
      dueAtMin: 120,
      status: 'pending',
    };

    const res = placeCalendarPiece(
      { ...base, calendarBoard: crowdedBoard, tasks: [placer, blockedO] },
      'cal-place-crowded',
      0,
      0
    );
    expect(res.accepted).toBe(true);
    expect(res.autoArchivedCol).toBeDefined();
    const archivedCol = res.autoArchivedCol!;
    for (let r = 0; r < CALENDAR_HOURS; r += 1) {
      expect(res.state.calendarBoard[r]![archivedCol]).toBeNull();
    }
  });
});

describe('chat triage, cross-app sheet lookup, and DND tool', () => {
  it('scores optimal, neutral, and blunder triage replies accurately', () => {
    const base = createInitialSimulation('analyst', makeSeededRng(31));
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

    const s1: SimulationState = {
      ...base,
      kpiScore: 70,
      tasks: [makeChat('c1'), makeChat('c2'), makeChat('c3')],
    };
    const rOpt = resolveChatTriage(s1, 'c1', optimalReply.id);
    expect(rOpt.accepted).toBe(true);
    expect(rOpt.quality).toBe('optimal');
    expect(rOpt.state.kpiScore).toBe(76);
    expect(rOpt.state.stats.currentStreak).toBe(1);

    const rNeu = resolveChatTriage(rOpt.state, 'c2', neutralReply.id);
    expect(rNeu.accepted).toBe(true);
    expect(rNeu.state.kpiScore).toBe(78.5);
    expect(rNeu.state.stats.currentStreak).toBe(1);

    const rBlu = resolveChatTriage(rNeu.state, 'c3', blunderReply.id);
    expect(rBlu.accepted).toBe(true);
    expect(rBlu.state.kpiScore).toBe(73.5);
    expect(rBlu.state.stats.currentStreak).toBe(0);
  });

  it('verifies cross-app sheet lookup and blocks non-urgent chat spawns during DND', () => {
    const base = createInitialSimulation('analyst', makeSeededRng(37));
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
    const state: SimulationState = { ...base, tasks: [crossChat], scheduledSurprises: [] };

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

describe('mid-shift corporate surprise events, active buffs, and hazards', () => {
  it('activates Coffee Boost (1.5x score + 15s spawn pause) or Keep Grinding reward from Coffee Run', () => {
    const base = createInitialSimulation('analyst', makeSeededRng(41));
    const mail: MailTask = {
      id: 'mail-buff-1',
      app: 'mail',
      mailKind: 'quick',
      from: 'Derek',
      fromRole: 'PM',
      senderDomain: 'northstar.com',
      subject: 'Quick check',
      incomingBody: 'Confirm?',
      replyTemplate: 'Confirmed, release notes are updated and ready for tonight.',
      importance: 'normal',
      createdAtMin: 0,
      dueAtMin: 120,
      status: 'pending',
    };

    const coffeeState: SimulationState = {
      ...base,
      kpiScore: 70,
      tasks: [mail],
      scheduledSurprises: [],
      spawnCooldownSec: 0.2,
      surprisePrompt: {
        kind: 'coffee_run',
        title: 'Mid-Shift Coffee Run',
        body: 'Step out for espresso?',
        secondsLeft: 20,
      },
    };

    const tookBreak = resolveSurprisePrompt(coffeeState, 'take_break');
    expect(tookBreak.resolved).toBe(true);
    expect(tookBreak.state.kpiScore).toBe(80);
    expect(tookBreak.state.activeBuffs.some((b) => b.kind === 'coffee_boost')).toBe(true);

    const duringPause = tickSimulation(tookBreak.state, 3, makeSeededRng(42));
    expect(duringPause.state.tasks.length).toBe(1);

    const boostedReply = completeMailTask(tookBreak.state, 'mail-buff-1', {
      wpm: 60,
      charsTyped: 60,
      typos: 0,
    });
    const unboostedReply = completeMailTask(
      { ...coffeeState, surprisePrompt: { kind: 'none' } },
      'mail-buff-1',
      { wpm: 60, charsTyped: 60, typos: 0 }
    );
    expect(boostedReply.state.stats.score).toBe(Math.round(unboostedReply.state.stats.score * 1.5));

    const keptGrinding = resolveSurprisePrompt(coffeeState, 'keep_grinding');
    expect(keptGrinding.resolved).toBe(true);
    expect(keptGrinding.state.stats.score).toBe(250);
    expect(keptGrinding.state.tools.quick_template.charges).toBe(3);
  });

  it('pauses spawns and doubles points during All-Hands Breather and awards Executive Spot-Check Bounty on 2 clears', () => {
    const base = createInitialSimulation('analyst', makeSeededRng(44));
    const twoChats: ChatTask[] = [0, 1].map((i) => ({
      id: `bounty-chat-${i}`,
      app: 'chat',
      sender: 'Elena',
      senderRole: 'Finance',
      kind: 'cross_app',
      message: 'Confirm total',
      expectedValue: '$100',
      createdAtMin: 0,
      dueAtMin: 120,
      status: 'pending',
    }));

    const breatherState: SimulationState = {
      ...base,
      kpiScore: 65,
      tasks: twoChats,
      scheduledSurprises: [],
      spawnCooldownSec: 0.1,
      tools: {
        dnd: { ...base.tools.dnd, charges: 1 },
        quick_template: { ...base.tools.quick_template, charges: 1 },
      },
      activeBuffs: [
        { kind: 'all_hands_breather', remainingSec: 25, scoreMultiplier: 2.0 },
        {
          kind: 'spot_check_bounty',
          remainingSec: 45,
          targetCount: 2,
          completedCount: 0,
          rewardScore: 400,
          rewardKpi: 10,
        },
      ],
    };

    const pausedTick = tickSimulation(breatherState, 4, makeSeededRng(45));
    expect(pausedTick.state.tasks.length).toBe(2);

    const first = resolveChatCrossApp(pausedTick.state, 'bounty-chat-0', '100');
    expect(first.accepted).toBe(true);
    expect(first.state.stats.score).toBe(420);
    const bountyMid = first.state.activeBuffs.find((b) => b.kind === 'spot_check_bounty');
    expect(bountyMid && bountyMid.kind === 'spot_check_bounty' ? bountyMid.completedCount : 0).toBe(
      1
    );

    const second = resolveChatCrossApp(first.state, 'bounty-chat-1', '100');
    expect(second.accepted).toBe(true);
    expect(second.events.some((e) => e.kind === 'bounty_completed')).toBe(true);
    expect(second.state.activeBuffs.some((b) => b.kind === 'spot_check_bounty')).toBe(false);
    expect(second.state.stats.score).toBeGreaterThanOrEqual(420 + 450 + 400);
    expect(second.state.kpiScore).toBe(90);
    expect(second.state.tools.quick_template.charges).toBe(2);
    expect(second.state.stats.surprisesCompleted).toBe(1);

    const expiringBountyState: SimulationState = {
      ...base,
      kpiScore: 70,
      tasks: [],
      scheduledSurprises: [],
      spawnCooldownSec: 9999,
      nextHazardCheckSec: 9999,
      activeBuffs: [
        {
          kind: 'spot_check_bounty',
          remainingSec: 3,
          targetCount: 2,
          completedCount: 0,
          rewardScore: 400,
          rewardKpi: 10,
        },
      ],
    };
    const afterExpiry = tickSimulation(expiringBountyState, 4, makeSeededRng(46));
    expect(afterExpiry.state.activeBuffs.length).toBe(0);
    expect(afterExpiry.state.kpiScore).toBe(70);
  });

  it('handles Intern Relief, VPN Reconnect reflex, and rebalanced Windows Update hazard', () => {
    const base = createInitialSimulation('analyst', makeSeededRng(50));
    const legitMail: MailTask = {
      id: 'relief-mail',
      app: 'mail',
      mailKind: 'quick',
      from: 'Priya',
      fromRole: 'People Ops',
      senderDomain: 'northstar.com',
      subject: 'Laptop ship?',
      incomingBody: 'Office or home?',
      replyTemplate: 'Ship to Austin office reception desk for Monday onboarding.',
      importance: 'normal',
      createdAtMin: 0,
      dueAtMin: 90,
      status: 'pending',
    };

    const reliefState: SimulationState = {
      ...base,
      tasks: [legitMail],
      surprisePrompt: {
        kind: 'intern_relief',
        title: 'Maya Offers Help',
        body: 'Clear a mail or sheet?',
        secondsLeft: 20,
      },
    };

    const acceptedMail = resolveSurprisePrompt(reliefState, 'accept_mail');
    expect(acceptedMail.resolved).toBe(true);
    expect(acceptedMail.state.tasks[0]?.status).toBe('completed');
    expect(acceptedMail.state.stats.surprisesCompleted).toBe(1);

    const vpnState: SimulationState = {
      ...base,
      kpiScore: 70,
      tasks: [],
      scheduledSurprises: [],
      spawnCooldownSec: 9999,
      nextHazardCheckSec: 9999,
      surprisePrompt: {
        kind: 'vpn_reconnect',
        title: 'VPN Re-Auth',
        body: 'Reconnect now!',
        secondsLeft: 4,
      },
    };

    const reconnected = resolveSurprisePrompt(vpnState, 'reconnect');
    expect(reconnected.resolved).toBe(true);
    expect(reconnected.state.kpiScore).toBe(73);
    expect(reconnected.state.stats.score).toBe(120);

    const vpnExpired = tickSimulation(vpnState, 5, makeSeededRng(51));
    expect(vpnExpired.state.surprisePrompt.kind).toBe('none');
    expect(vpnExpired.state.kpiScore).toBe(64);

    const hazardState: SimulationState = {
      ...base,
      kpiScore: 70,
      tasks: [],
      scheduledSurprises: [],
      spawnCooldownSec: 9999,
      nextHazardCheckSec: 9999,
      hazard: { kind: 'windows_update', secondsLeft: 8, postponedCount: 0 },
    };

    const postponed = postponeHazard(hazardState);
    expect(postponed.postponed).toBe(true);
    expect(postponed.state.kpiScore).toBe(74);
    expect(postponed.state.stats.score).toBe(120);

    let expiring = hazardState;
    for (let i = 0; i < 2; i += 1) {
      expiring = tickSimulation(expiring, 5, makeSeededRng(52)).state;
    }
    expect(expiring.hazard.kind).toBe('none');
    expect(expiring.kpiScore).toBe(60);
  });
});

describe('slides 365 mechanics', () => {
  it('validates align_element snap tolerance, snaps coordinates, and handles multi-element slides', () => {
    const base = createInitialSimulation('analyst', makeSeededRng(61));
    const alignSlide: SlideTask = {
      id: 'slide-align-test',
      app: 'slides',
      deckName: 'FY26_Operating_Plan.pptx',
      slideNumber: 12,
      slideTitle: 'FY26 Targets',
      presenter: 'Hannah Brooks',
      issueKind: 'align_element',
      instruction: 'Align both offset KPI cards.',
      elements: [
        {
          id: 'el-card-1',
          kind: 'kpi_card',
          label: 'Enterprise ARR',
          bodyText: '$28.5M',
          x: 232,
          y: 178,
          width: 176,
          height: 148,
          interactive: true,
          issueKind: 'align_element',
          targetX: 232,
          targetY: 104,
          resolved: false,
        },
        {
          id: 'el-card-2',
          kind: 'kpi_card',
          label: 'CAC Payback',
          bodyText: '11.4 Mo',
          x: 450,
          y: 168,
          width: 176,
          height: 148,
          interactive: true,
          issueKind: 'align_element',
          targetX: 428,
          targetY: 104,
          resolved: false,
        },
      ],
      createdAtMin: 0,
      dueAtMin: 120,
      status: 'pending',
    };

    const state: SimulationState = { ...base, kpiScore: 70, tasks: [alignSlide] };

    const farDrop = resolveSlideElement(state, 'slide-align-test', 'el-card-1', {
      kind: 'align',
      x: 232,
      y: 104 + SLIDE_SNAP_TOLERANCE_PX + 1,
    });
    expect(farDrop.accepted).toBe(false);
    expect(farDrop.completed).toBe(false);
    expect(farDrop.reason).toContain('Smart Guides');

    const firstSnap = resolveSlideElement(state, 'slide-align-test', 'el-card-1', {
      kind: 'align',
      x: 244,
      y: 118,
    });
    expect(firstSnap.accepted).toBe(true);
    expect(firstSnap.completed).toBe(false);
    const midSlide = firstSnap.state.tasks.find((t): t is SlideTask => t.id === 'slide-align-test')!;
    expect(midSlide.status).toBe('pending');
    expect(midSlide.elements[0]?.x).toBe(232);
    expect(midSlide.elements[0]?.y).toBe(104);
    expect(midSlide.elements[0]?.resolved).toBe(true);

    const secondSnap = resolveSlideElement(firstSnap.state, 'slide-align-test', 'el-card-2', {
      kind: 'align',
      x: 412,
      y: 92,
    });
    expect(secondSnap.accepted).toBe(true);
    expect(secondSnap.completed).toBe(true);
    const doneSlide = secondSnap.state.tasks.find(
      (t): t is SlideTask => t.id === 'slide-align-test'
    )!;
    expect(doneSlide.status).toBe('completed');
    expect(doneSlide.elements[1]?.x).toBe(428);
    expect(doneSlide.elements[1]?.y).toBe(104);
    expect(secondSnap.state.stats.slidesPolished).toBe(1);
    expect(secondSnap.state.stats.tasksCompleted).toBe(1);
    expect(secondSnap.state.stats.score).toBe(240);
    expect(secondSnap.state.kpiScore).toBe(76);
  });

  it('rejects distractor charts and inserts the matching chart visual cleanly', () => {
    const base = createInitialSimulation('analyst', makeSeededRng(62));
    const chartSlide: SlideTask = {
      id: 'slide-chart-test',
      app: 'slides',
      deckName: 'Q4_Growth_Pitch.pptx',
      slideNumber: 3,
      slideTitle: 'Quarterly ARR Growth',
      presenter: 'Hannah Brooks',
      issueKind: 'insert_chart',
      instruction: 'Insert the matching ARR growth chart.',
      elements: [
        {
          id: 'el-slot',
          kind: 'placeholder',
          label: 'Insert Matching Chart',
          bodyText: 'Missing visual',
          x: 268,
          y: 104,
          width: 336,
          height: 228,
          interactive: true,
          issueKind: 'insert_chart',
          chartOptions: [
            {
              id: 'opt-wrong',
              label: 'Pantry Spend',
              subtitle: 'Cold brew breakdown',
              visual: 'bar_cost',
              correct: false,
            },
            {
              id: 'opt-right',
              label: 'Quarterly ARR Growth',
              subtitle: 'Q1 $4.1M -> Q4 $6.8M',
              visual: 'bar_growth',
              correct: true,
            },
          ],
          resolved: false,
        },
      ],
      createdAtMin: 0,
      dueAtMin: 120,
      status: 'pending',
    };

    const state: SimulationState = { ...base, tasks: [chartSlide] };

    const wrongRes = resolveSlideElement(state, 'slide-chart-test', 'el-slot', {
      kind: 'insert_chart',
      optionId: 'opt-wrong',
    });
    expect(wrongRes.accepted).toBe(false);
    expect(wrongRes.completed).toBe(false);
    expect(wrongRes.reason).toContain('does not match');

    const rightRes = resolveSlideElement(state, 'slide-chart-test', 'el-slot', {
      kind: 'insert_chart',
      optionId: 'opt-right',
    });
    expect(rightRes.accepted).toBe(true);
    expect(rightRes.completed).toBe(true);
    const updated = rightRes.state.tasks.find((t): t is SlideTask => t.id === 'slide-chart-test')!;
    expect(updated.status).toBe('completed');
    expect(updated.elements[0]?.kind).toBe('chart');
    expect(updated.elements[0]?.chartVisual).toBe('bar_growth');
    expect(updated.elements[0]?.label).toBe('Quarterly ARR Growth');
    expect(rightRes.state.stats.slidesPolished).toBe(1);
  });

  it('rejects wrong typo fixes and replaces headline typo case-insensitively', () => {
    const base = createInitialSimulation('analyst', makeSeededRng(63));
    const typoSlide: SlideTask = {
      id: 'slide-typo-test',
      app: 'slides',
      deckName: 'Q4_Board_Summary.pptx',
      slideNumber: 2,
      slideTitle: 'Q4 Revenue Forecast',
      presenter: 'David Park',
      issueKind: 'fix_typo',
      instruction: 'Fix the misspelled headline word.',
      elements: [
        {
          id: 'el-head',
          kind: 'headline',
          label: 'Board Headline',
          bodyText: 'Q4 Reveune Forecast & Guidance',
          x: 36,
          y: 24,
          width: 568,
          height: 56,
          interactive: true,
          issueKind: 'fix_typo',
          typoWord: 'Reveune',
          correctWord: 'Revenue',
          typoSuggestions: ['Revenue', 'Revue', 'Revamp'],
          resolved: false,
        },
      ],
      createdAtMin: 0,
      dueAtMin: 120,
      status: 'pending',
    };

    const state: SimulationState = { ...base, tasks: [typoSlide] };

    const wrongRes = resolveSlideElement(state, 'slide-typo-test', 'el-head', {
      kind: 'fix_typo',
      text: 'Revamp',
    });
    expect(wrongRes.accepted).toBe(false);
    expect(wrongRes.completed).toBe(false);
    expect(wrongRes.reason).toContain('spelling');

    const okRes = resolveSlideElement(state, 'slide-typo-test', 'el-head', {
      kind: 'fix_typo',
      text: '  rEvEnUe  ',
    });
    expect(okRes.accepted).toBe(true);
    expect(okRes.completed).toBe(true);
    const updated = okRes.state.tasks.find((t): t is SlideTask => t.id === 'slide-typo-test')!;
    expect(updated.status).toBe('completed');
    expect(updated.elements[0]?.bodyText).toBe('Q4 Revenue Forecast & Guidance');
    expect(updated.elements[0]?.resolved).toBe(true);
    expect(okRes.state.stats.slidesPolished).toBe(1);
  });
});

describe('daily shift modifiers', () => {
  it('seeds modifier-specific openers, boosts pitch_crunch slides and 1.15x score, and raises security_audit phishing rate', () => {
    const pitchInit = createInitialSimulation('analyst', makeSeededRng(70), 'pitch_crunch');
    expect(pitchInit.modifier).toBe('pitch_crunch');
    expect(pitchInit.tasks.map((t) => t.app)).toEqual(['mail', 'slides']);

    const calInit = createInitialSimulation('analyst', makeSeededRng(71), 'calendar_blitz');
    expect(calInit.tasks.map((t) => t.app)).toEqual(['mail', 'calendar']);

    const stdInit = createInitialSimulation('analyst', makeSeededRng(72), 'standard');
    expect(stdInit.tasks.map((t) => t.app)).toEqual(['mail', 'sheets']);

    const slideToScore: SlideTask = {
      id: 'mod-slide-1',
      app: 'slides',
      deckName: 'Pitch.pptx',
      slideNumber: 1,
      slideTitle: 'Score Test',
      presenter: 'David Park',
      issueKind: 'fix_typo',
      instruction: 'Fix typo.',
      elements: [
        {
          id: 'h1',
          kind: 'headline',
          label: 'Headline',
          bodyText: 'Q4 Buget Review',
          x: 36,
          y: 24,
          width: 568,
          height: 56,
          interactive: true,
          issueKind: 'fix_typo',
          typoWord: 'Buget',
          correctWord: 'Budget',
          resolved: false,
        },
      ],
      createdAtMin: 0,
      dueAtMin: 120,
      status: 'pending',
    };

    const stdScoreRes = resolveSlideElement(
      { ...stdInit, tasks: [slideToScore] },
      'mod-slide-1',
      'h1',
      { kind: 'fix_typo', text: 'Budget' }
    );
    const pitchScoreRes = resolveSlideElement(
      { ...pitchInit, tasks: [slideToScore] },
      'mod-slide-1',
      'h1',
      { kind: 'fix_typo', text: 'Budget' }
    );
    expect(stdScoreRes.state.stats.score).toBe(240);
    expect(pitchScoreRes.state.stats.score).toBe(
      Math.round(240 * SHIFT_MODIFIER_CONFIG.pitch_crunch.scoreMultiplier)
    );

    const sampleSpawns = (modifier: 'standard' | 'pitch_crunch' | 'security_audit', count: number) => {
      const rng = makeSeededRng(99);
      let state = createInitialSimulation('analyst', rng, modifier);
      let slides = 0;
      let mails = 0;
      let phishing = 0;
      for (let i = 0; i < count; i += 1) {
        const clean: SimulationState = {
          ...state,
          tasks: [],
          scheduledSurprises: [],
          spawnCooldownSec: 0.05,
          nextHazardCheckSec: 9999,
        };
        const step = tickSimulation(clean, 0.2, rng);
        state = step.state;
        const spawned = state.tasks[0];
        if (spawned?.app === 'slides') {
          slides += 1;
        }
        if (spawned?.app === 'mail') {
          mails += 1;
          if (spawned.mailKind === 'phishing') {
            phishing += 1;
          }
        }
      }
      return { slides, mails, phishing };
    };

    const stdCounts = sampleSpawns('standard', 240);
    const pitchCounts = sampleSpawns('pitch_crunch', 240);
    const secCounts = sampleSpawns('security_audit', 240);

    expect(pitchCounts.slides).toBeGreaterThan(stdCounts.slides * 1.5);
    expect(secCounts.phishing / Math.max(1, secCounts.mails)).toBeGreaterThan(
      stdCounts.phishing / Math.max(1, stdCounts.mails) + 0.1
    );
  });
});

describe('day 1 intern onboarding flow', () => {
  it('progresses mail_intro -> sheets_intro -> calendar_intro -> chat_intro -> slides_intro -> done', () => {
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
    expect(calTask.shapeId).toBe('L');
    const afterCal = placeCalendarPiece(state, calTask.id, 3, 0, 0);
    expect(afterCal.accepted).toBe(true);
    state = afterCal.state;
    expect(state.onboardingStep).toBe('chat_intro');
    expect(getUnreadCounts(state).chat).toBe(1);

    const chatTask = state.tasks.find((t): t is ChatTask => t.app === 'chat')!;
    const afterChat = resolveChatCrossApp(state, chatTask.id, '$482,500');
    expect(afterChat.accepted).toBe(true);
    state = afterChat.state;
    expect(state.onboardingStep).toBe('slides_intro');
    expect(getUnreadCounts(state).slides).toBe(1);

    const slideTask = state.tasks.find((t): t is SlideTask => t.app === 'slides')!;
    expect(slideTask.deckName).toBe('Day1_Ops_Overview.pptx');
    const offsetCard = slideTask.elements.find((el) => el.interactive)!;
    const afterSlide = resolveSlideElement(state, slideTask.id, offsetCard.id, {
      kind: 'align',
      x: offsetCard.targetX! + 8,
      y: offsetCard.targetY! - 6,
    });
    expect(afterSlide.accepted).toBe(true);
    expect(afterSlide.completed).toBe(true);
    state = afterSlide.state;
    expect(state.onboardingStep).toBe('done');
    expect(state.stats.tasksCompleted).toBe(5);
    expect(state.stats.crossAppResolved).toBe(1);
    expect(state.stats.slidesPolished).toBe(1);
  });
});
