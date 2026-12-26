import { describe, expect, it } from 'vitest';
import {
  CALENDAR_DAYS,
  CALENDAR_DAY_LABELS,
  CALENDAR_HOURS,
  DIFFICULTY_CONFIG,
  DIFFICULTY_ORDER,
  INITIAL_KPI_SCORE,
  POLYOMINO_SHAPES,
  SHIFT_DURATION_MINUTES,
  SHIFT_MODIFIER_CONFIG,
  SHIFT_MODIFIER_ORDER,
  SLIDE_CANVAS_HEIGHT,
  SLIDE_CANVAS_WIDTH,
  SLIDE_SNAP_TOLERANCE_BY_DIFFICULTY,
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
  getInitialFixedCalendarCells,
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
  getTaskComplexityTier,
  getToolEarnableCharges,
  getToolRemainingRunUses,
  getUnreadCounts,
  getWorkdayPeriod,
  hasAnyValidPlacement,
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
          expect(el.chartOptions?.length).toBe(4);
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
    expect(DIFFICULTY_CONFIG.intern.slaMultiplier).toBe(1.6);
    expect(DIFFICULTY_CONFIG.analyst.baseSpawnIntervalSec).toBe(22);
    expect(DIFFICULTY_CONFIG.analyst.backlogThreshold).toBe(5);
    expect(DIFFICULTY_CONFIG.manager.backlogThreshold).toBe(5);
    expect(DIFFICULTY_CONFIG.vp.kpiDrainPerOverflowTaskPerSec).toBe(0.78);
    expect(DIFFICULTY_CONFIG.intern.quickTemplateRunCap).toBe(3);
    expect(DIFFICULTY_CONFIG.analyst.quickTemplateRunCap).toBe(3);
    expect(DIFFICULTY_CONFIG.manager.quickTemplateRunCap).toBe(2);
    expect(DIFFICULTY_CONFIG.vp.quickTemplateRunCap).toBe(1);

    const internSim = createInitialSimulation('intern', makeSeededRng(1));
    const managerSim = createInitialSimulation('manager', makeSeededRng(2));
    expect(internSim.kpiScore).toBe(85);
    expect(internSim.tools.dnd.charges).toBe(1);
    expect(internSim.tools.dnd.streakNeeded).toBe(3);
    expect(internSim.tools.quick_template.charges).toBe(2);
    expect(internSim.tools.quick_template.runCap).toBe(3);
    expect(internSim.tools.quick_template.streakNeeded).toBe(4);
    expect(managerSim.tools.quick_template.charges).toBe(1);
    expect(managerSim.tools.quick_template.runCap).toBe(2);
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
      auditBrief: 'Verify total revenue.',
      auditErrors: 0,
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
      auditBrief: 'Fix broken total formula.',
      auditErrors: 0,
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
      auditBrief: 'Flag out-of-policy expenses.',
      auditErrors: 0,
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
    expect(rowRes.state.kpiScore).toBe(77.5);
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
    expect(comboRes.state.kpiScore).toBe(71.5);
    const clearEv = comboRes.events.find((e) => e.kind === 'calendar_lines_cleared');
    expect(clearEv && clearEv.kind === 'calendar_lines_cleared' ? clearEv.bonusPoints : 0).toBe(
      480
    );
  });

  it('supports rotateCalendarTask and Tentative Hold without free SLA boost (locked until next placement)', () => {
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
    expect(held.state.calendarHoldLocked).toBe(true);
    const heldTask = held.state.tasks.find((t): t is CalendarTask => t.id === 'cal-hold-1');
    expect(heldTask?.dueAtMin).toBe(90);

    const unheld = toggleHoldCalendarTask(held.state, 'cal-hold-1');
    expect(unheld.heldTaskId).toBeNull();
    expect(unheld.state.calendarHoldLocked).toBe(true);

    const reheld = toggleHoldCalendarTask(unheld.state, 'cal-hold-1');
    expect(reheld.changed).toBe(false);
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
    expect(rOpt.state.kpiScore).toBe(75.5);
    expect(rOpt.state.stats.currentStreak).toBe(1);

    const rNeu = resolveChatTriage(rOpt.state, 'c2', neutralReply.id);
    expect(rNeu.accepted).toBe(true);
    expect(rNeu.state.kpiScore).toBe(76.5);
    expect(rNeu.state.stats.currentStreak).toBe(1);

    const rBlu = resolveChatTriage(rNeu.state, 'c3', blunderReply.id);
    expect(rBlu.accepted).toBe(true);
    expect(rBlu.state.kpiScore).toBe(70.5);
    expect(rBlu.state.stats.currentStreak).toBe(0);
    expect(rBlu.state.stats.tasksMissed).toBe(1);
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
    expect(tookBreak.state.kpiScore).toBe(78);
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
    expect(keptGrinding.state.tools.quick_template.charges).toBe(2);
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
    expect(first.state.stats.score).toBe(500);
    const bountyMid = first.state.activeBuffs.find((b) => b.kind === 'spot_check_bounty');
    expect(bountyMid && bountyMid.kind === 'spot_check_bounty' ? bountyMid.completedCount : 0).toBe(
      1
    );

    const second = resolveChatCrossApp(first.state, 'bounty-chat-1', '100');
    expect(second.accepted).toBe(true);
    expect(second.events.some((e) => e.kind === 'bounty_completed')).toBe(true);
    expect(second.state.activeBuffs.some((b) => b.kind === 'spot_check_bounty')).toBe(false);
    expect(second.state.stats.score).toBeGreaterThanOrEqual(500 + 530 + 400);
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
      presenterNotes: 'Align KPI cards to top row.',
      issueKind: 'align_element',
      instruction: 'Align both offset KPI cards.',
      totalIssues: 2,
      mistakes: 0,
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
      x: 238,
      y: 112,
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
      x: 422,
      y: 98,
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
    expect(secondSnap.state.stats.score).toBe(205);
    expect(secondSnap.state.kpiScore).toBe(76.5);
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
      presenterNotes: 'Show Q1 to Q4 ARR progression.',
      issueKind: 'insert_chart',
      instruction: 'Insert the matching ARR growth chart.',
      totalIssues: 1,
      mistakes: 0,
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
    expect(wrongRes.kpiDelta).toBe(-3);
    expect(wrongRes.reason).toContain('contradicts');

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
      presenterNotes: 'Proofread headline before board deck.',
      issueKind: 'fix_typo',
      instruction: 'Fix the misspelled headline word.',
      totalIssues: 1,
      mistakes: 0,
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
      presenterNotes: 'Fix budget typo.',
      issueKind: 'fix_typo',
      instruction: 'Fix typo.',
      totalIssues: 1,
      mistakes: 0,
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
    expect(stdScoreRes.state.stats.score).toBe(185);
    expect(pitchScoreRes.state.stats.score).toBe(
      Math.round(185 * SHIFT_MODIFIER_CONFIG.pitch_crunch.scoreMultiplier)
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

describe('email quick_template hard per-run cap', () => {
  it('enforces quickTemplateRunCap across all difficulties and blocks streak, bounty, and coffee_run bypasses', () => {
    const expectedCaps = { intern: 3, analyst: 3, manager: 2, vp: 1 } as const;

    for (const diff of DIFFICULTY_ORDER) {
      const state = createInitialSimulation(diff, makeSeededRng(101));
      const qt = state.tools.quick_template;
      expect(qt.runCap).toBe(expectedCaps[diff]);
      expect(qt.usesThisRun).toBe(0);
      expect(qt.usesThisRun + qt.charges).toBeLessThanOrEqual(expectedCaps[diff]);
      expect(getToolRemainingRunUses(qt)).toBe(expectedCaps[diff]);
      expect(getToolEarnableCharges(qt)).toBe(expectedCaps[diff] - qt.charges);
    }

    const vpState = createInitialSimulation('vp', makeSeededRng(202));
    expect(vpState.tools.quick_template.charges).toBe(1);
    expect(vpState.tools.quick_template.runCap).toBe(1);
    expect(getToolEarnableCharges(vpState.tools.quick_template)).toBe(0);

    const phishingMail: MailTask = {
      id: 'cap-phish-1',
      app: 'mail',
      mailKind: 'phishing',
      from: 'IT Helpdesk',
      fromRole: 'External',
      senderDomain: 'northstar-login.co',
      subject: 'Password reset',
      incomingBody: 'Click now to verify credentials.',
      replyTemplate: 'Reset complete.',
      importance: 'high',
      createdAtMin: 0,
      dueAtMin: 60,
      status: 'pending',
    };
    const skipPhish = activateTool({ ...vpState, tasks: [phishingMail] }, 'quick_template');
    expect(skipPhish.activated).toBe(false);
    expect(skipPhish.state.tools.quick_template.usesThisRun).toBe(0);
    expect(skipPhish.state.tools.quick_template.charges).toBe(1);

    const legit1: MailTask = {
      id: 'cap-mail-1',
      app: 'mail',
      mailKind: 'quick',
      from: 'Elena Morales',
      fromRole: 'VP Ops',
      senderDomain: 'northstar.com',
      subject: 'Status check',
      incomingBody: 'Need quick update.',
      replyTemplate: 'On track for noon delivery.',
      importance: 'normal',
      createdAtMin: 0,
      dueAtMin: 60,
      status: 'pending',
    };
    const legit2: MailTask = { ...legit1, id: 'cap-mail-2' };
    const used = activateTool({ ...vpState, tasks: [legit1, legit2] }, 'quick_template');
    expect(used.activated).toBe(true);
    expect(used.state.tools.quick_template.usesThisRun).toBe(1);
    expect(used.state.tools.quick_template.charges).toBe(0);
    expect(getToolRemainingRunUses(used.state.tools.quick_template)).toBe(0);
    expect(used.state.stats.peakWpm).toBe(0);
    expect(used.state.tools.quick_template.streakProgress).toBe(0);

    const afterCooldown: SimulationState = {
      ...used.state,
      tools: {
        ...used.state.tools,
        quick_template: { ...used.state.tools.quick_template, cooldownRemainingSec: 0 },
      },
    };
    const blocked = activateTool(afterCooldown, 'quick_template');
    expect(blocked.activated).toBe(false);
    expect(blocked.reason?.toLowerCase()).toContain('limit');

    let streakState = afterCooldown;
    for (let i = 0; i < 4; i += 1) {
      const m: MailTask = { ...legit1, id: `streak-mail-${i}` };
      const res = completeMailTask(
        { ...streakState, tasks: [m] },
        m.id,
        { wpm: 60, charsTyped: m.replyTemplate.length, typos: 0 }
      );
      streakState = res.state;
    }
    expect(streakState.tools.quick_template.charges).toBe(0);
    expect(streakState.tools.quick_template.usesThisRun).toBe(1);
    expect(streakState.tools.quick_template.streakProgress).toBe(0);

    const coffeeState: SimulationState = {
      ...streakState,
      surprisePrompt: {
        kind: 'coffee_run',
        title: 'Coffee Run',
        body: 'Refuel or push through',
        secondsLeft: 30,
      },
    };
    const afterCoffee = resolveSurprisePrompt(coffeeState, 'keep_grinding');
    expect(afterCoffee.resolved).toBe(true);
    expect(afterCoffee.state.tools.quick_template.charges).toBe(0);
    expect(afterCoffee.state.tools.quick_template.usesThisRun).toBe(1);

    const bountyMail: MailTask = { ...legit1, id: 'bounty-mail-1' };
    const bountyState: SimulationState = {
      ...afterCoffee.state,
      tasks: [bountyMail],
      activeBuffs: [
        {
          kind: 'spot_check_bounty',
          remainingSec: 60,
          targetCount: 1,
          completedCount: 0,
          rewardScore: 400,
          rewardKpi: 8,
        },
      ],
    };
    const afterBounty = completeMailTask(bountyState, bountyMail.id, {
      wpm: 62,
      charsTyped: bountyMail.replyTemplate.length,
      typos: 0,
    });
    expect(afterBounty.state.tools.quick_template.charges).toBe(0);
    expect(afterBounty.state.tools.quick_template.usesThisRun).toBe(1);
  });
});

describe('reworked slides, sheets, chat, and calendar mechanics', () => {
  it('validates all 12 slide templates, difficulty snap tolerances, fix_data, flag_word, and mistake penalties', () => {
    expect(SLIDE_TEMPLATES.length).toBeGreaterThanOrEqual(12);
    for (const tpl of SLIDE_TEMPLATES) {
      expect(tpl.presenterNotes.trim().length).toBeGreaterThan(10);
      expect(tpl.slaMinutes).toBeGreaterThanOrEqual(55);
      expect(tpl.slaMinutes).toBeLessThanOrEqual(72);
      const tieredDefects = tpl.elements.filter((el) => el.interactive);
      expect(tieredDefects.length).toBeGreaterThanOrEqual(3);
      for (const el of tpl.elements) {
        expect(el.x).toBeGreaterThanOrEqual(0);
        expect(el.y).toBeGreaterThanOrEqual(0);
        expect(el.x + el.width).toBeLessThanOrEqual(SLIDE_CANVAS_WIDTH);
        expect(el.y + el.height).toBeLessThanOrEqual(SLIDE_CANVAS_HEIGHT);
      }
    }

    expect(SLIDE_SNAP_TOLERANCE_BY_DIFFICULTY.intern).toBe(12);
    expect(SLIDE_SNAP_TOLERANCE_BY_DIFFICULTY.analyst).toBe(10);
    expect(SLIDE_SNAP_TOLERANCE_BY_DIFFICULTY.vp).toBe(8);

    const vpInit = createInitialSimulation('vp', makeSeededRng(303));
    const customSlide: SlideTask = {
      id: 'rework-slide-1',
      app: 'slides',
      deckName: 'Q4_Board_Review.pptx',
      slideNumber: 2,
      slideTitle: 'Q4 Revenue Update',
      presenter: 'Elena Morales',
      issueKind: 'fix_data',
      instruction: 'Verify figures and copy against speaker notes.',
      presenterNotes: 'Confirm NRR is 118.2% and fix copy.',
      totalIssues: 2,
      mistakes: 0,
      elements: [
        {
          id: 'h1',
          kind: 'headline',
          label: 'Headline',
          x: 24,
          y: 20,
          width: 400,
          height: 44,
          bodyText: 'Q4 Reveneu Performance',
          typoWord: 'Reveneu',
          correctWord: 'Revenue',
          typoSuggestions: ['Revenue', 'Revenues', 'Review', 'Renewal'],
          interactive: true,
          resolved: false,
          issueKind: 'fix_typo',
        },
        {
          id: 'k1',
          kind: 'kpi_card',
          label: 'Net Retention',
          x: 24,
          y: 90,
          width: 180,
          height: 90,
          bodyText: '112.4% NRR',
          expectedValue: '118.2%',
          interactive: true,
          resolved: false,
          issueKind: 'fix_data',
        },
      ],
      createdAtMin: 0,
      dueAtMin: 65,
      status: 'pending',
    };

    const badWord = resolveSlideElement(
      { ...vpInit, stats: { ...vpInit.stats, currentStreak: 3 }, tasks: [customSlide] },
      customSlide.id,
      'h1',
      { kind: 'flag_word', word: 'Performance' }
    );
    expect(badWord.accepted).toBe(false);
    expect(badWord.kpiDelta).toBe(-2);
    expect(badWord.state.stats.currentStreak).toBe(0);

    const goodWord = resolveSlideElement(badWord.state, customSlide.id, 'h1', {
      kind: 'flag_word',
      word: 'Reveneu',
    });
    expect(goodWord.accepted).toBe(true);
    expect(goodWord.completed).toBe(false);

    const badData = resolveSlideElement(goodWord.state, customSlide.id, 'k1', {
      kind: 'fix_data',
      value: '110.0%',
    });
    expect(badData.accepted).toBe(false);
    expect(badData.kpiDelta).toBe(-4);

    const fixTypo = resolveSlideElement(badData.state, customSlide.id, 'h1', {
      kind: 'fix_typo',
      text: 'Revenue',
    });
    expect(fixTypo.accepted).toBe(true);
    expect(fixTypo.completed).toBe(false);

    const fixData = resolveSlideElement(fixTypo.state, customSlide.id, 'k1', {
      kind: 'fix_data',
      value: '118.2% NRR',
    });
    expect(fixData.accepted).toBe(true);
    expect(fixData.completed).toBe(true);
  });

  it('validates all 14 sheet templates, healthy-cell penalties, row-level flagging, and clean-sheet bonus', () => {
    expect(SHEET_TEMPLATES.length).toBeGreaterThanOrEqual(14);
    for (const tpl of SHEET_TEMPLATES) {
      expect(tpl.rows.length).toBeGreaterThanOrEqual(5);
      expect(tpl.defects.length).toBeGreaterThanOrEqual(2);
      expect(tpl.auditBrief.trim().length).toBeGreaterThan(10);
      expect((tpl.crossAppQueries ?? []).length).toBeGreaterThanOrEqual(3);
      for (const defect of tpl.defects) {
        const cleanVal = tpl.rows[defect.rowIndex]?.[defect.colKey];
        expect(cleanVal).toBeDefined();
      }
    }

    const analyst = createInitialSimulation('analyst', makeSeededRng(404));
    const sheet: SheetTask = {
      id: 'rework-sheet-1',
      app: 'sheets',
      fileName: 'Q4_Audit.xlsx',
      sheetTab: 'Summary',
      title: 'Q4 Audit',
      auditBrief: 'Verify subtotals and flag policy violations over $1,200.',
      auditErrors: 0,
      columns: [
        { key: 'item', label: 'Item' },
        { key: 'amount', label: 'Amount', align: 'right' },
      ],
      rows: [
        { item: 'Cloud Host', amount: '$400' },
        { item: 'Executive Dinner', amount: '$1,850' },
      ],
      defects: [
        {
          rowIndex: 1,
          colKey: 'amount',
          auditKind: 'flag_anomaly',
          currentValue: '$1,850',
          expectedValue: 'FLAG',
          resolvedDisplayValue: 'Flagged',
          formulaHint: 'Flag items above $1,200 cap',
          issueLabel: 'Exceeds $1,200 cap',
          fixed: false,
        },
      ],
      referenceKey: { label: 'Host', cellRef: 'B1', value: '$400' },
      createdAtMin: 0,
      dueAtMin: 60,
      status: 'pending',
    };

    const healthyEdit = fixSheetCell(
      { ...analyst, tasks: [sheet] },
      sheet.id,
      0,
      'amount',
      '$999'
    );
    expect(healthyEdit.accepted).toBe(false);
    expect(healthyEdit.kpiDelta).toBe(-3);
    expect(healthyEdit.state.kpiScore).toBe(analyst.kpiScore - 3);

    const flagRes = flagSheetAnomaly(healthyEdit.state, sheet.id, 1, 'item');
    expect(flagRes.accepted).toBe(true);
    expect(flagRes.completed).toBe(true);
  });

  it('validates all 16 chat templates, 2-step pushback, blunder penalties, and cross-app stale detection', () => {
    expect(CHAT_TRIAGE_TEMPLATES.length).toBeGreaterThanOrEqual(16);
    for (const tpl of CHAT_TRIAGE_TEMPLATES) {
      expect(tpl.replies.length).toBeGreaterThanOrEqual(4);
      expect(tpl.replies.filter((r) => r.quality === 'optimal').length).toBe(1);
      expect(tpl.replies.filter((r) => r.quality === 'neutral').length).toBe(1);
      expect(tpl.replies.filter((r) => r.quality === 'blunder').length).toBeGreaterThanOrEqual(2);
    }

    const mgr = createInitialSimulation('manager', makeSeededRng(505));
    const pushbackChat: ChatTask = {
      id: 'rework-chat-1',
      app: 'chat',
      kind: 'triage',
      sender: 'VP Sales',
      senderRole: 'Sales',
      channelLabel: '#deal-desk',
      message: 'Can we approve a 25% discount without Deal Desk?',
      replies: [
        { id: 'opt', text: 'Route to Deal Desk first per policy.', quality: 'optimal', responseText: 'Hold firm.' },
        { id: 'neu', text: 'Let me check later today.', quality: 'neutral', responseText: 'Slow.' },
        { id: 'blu', text: 'Sure, approve it right now.', quality: 'blunder', responseText: 'Policy breach.' },
      ],
      followUp: {
        message: 'Client says they walk without instant approval — final call?',
        replies: [
          { id: 'opt2', text: 'Still requires Deal Desk sign-off; I escalated urgently.', quality: 'optimal', responseText: 'Clean.' },
          { id: 'blu2', text: 'Fine, bypass Deal Desk just this once.', quality: 'blunder', responseText: 'Audit fail.' },
        ],
      },
      createdAtMin: 0,
      dueAtMin: 40,
      status: 'pending',
    };

    const step1 = resolveChatTriage({ ...mgr, tasks: [pushbackChat] }, pushbackChat.id, 'opt');
    expect(step1.accepted).toBe(true);
    const updated = step1.state.tasks[0] as ChatTask;
    expect(updated.status).toBe('pending');
    expect(updated.followUp?.triggered).toBe(true);
    expect(updated.dueAtMin).toBe(58);

    const step2Blunder = resolveChatTriage(
      { ...step1.state, stats: { ...step1.state.stats, currentStreak: 3 } },
      pushbackChat.id,
      'blu2'
    );
    expect(step2Blunder.quality).toBe('blunder');
    expect(step2Blunder.state.kpiScore).toBe(step1.state.kpiScore - 6);
    expect(step2Blunder.state.stats.currentStreak).toBe(0);
    expect(step2Blunder.state.stats.tasksMissed).toBe(1);

    const crossChat: ChatTask = {
      id: 'rework-cross-1',
      app: 'chat',
      kind: 'cross_app',
      sender: 'Finance',
      senderRole: 'FP&A',
      message: 'Which team has the highest open reqs?',
      expectedValue: 'Engineering',
      acceptedAliases: ['Eng'],
      staleExpectedValue: 'Marketing',
      createdAtMin: 0,
      dueAtMin: 50,
      status: 'pending',
    };
    const staleTry = resolveChatCrossApp({ ...mgr, tasks: [crossChat] }, crossChat.id, 'Marketing');
    expect(staleTry.accepted).toBe(false);
    expect(staleTry.kpiDelta).toBe(-3);
    expect(staleTry.reason?.toLowerCase()).toContain('unaudited');

    const aliasTry = resolveChatCrossApp(staleTry.state, crossChat.id, 'Eng');
    expect(aliasTry.accepted).toBe(true);
  });

  it('validates all 22 calendar templates across all 4 board densities, pentominoes, hold lock, invalid drop penalty, and overbook purge', () => {
    expect(CALENDAR_TEMPLATES.length).toBeGreaterThanOrEqual(20);
    expect(POLYOMINO_SHAPES.P5.length).toBe(5);
    expect(POLYOMINO_SHAPES.U5.length).toBe(5);
    expect(POLYOMINO_SHAPES.W5.length).toBe(5);

    const expectedFixed = { intern: 6, analyst: 9, manager: 11, vp: 13 } as const;
    for (const diff of DIFFICULTY_ORDER) {
      expect(getInitialFixedCalendarCells(diff).length).toBe(expectedFixed[diff]);
      const board = createInitialCalendarBoard(diff);
      for (const tpl of CALENDAR_TEMPLATES) {
        const probe: CalendarTask = {
          id: `probe-${diff}-${tpl.templateId}`,
          app: 'calendar',
          title: tpl.title,
          organizer: tpl.organizer,
          shapeId: tpl.shapeId,
          rotation: 0,
          color: tpl.color,
          constraintLabel: tpl.constraintLabel,
          allowedDays: tpl.allowedDays,
          allowedHours: tpl.allowedHours,
          priority: tpl.priority,
          rotationLocked: tpl.rotationLocked,
          bufferMode: tpl.bufferMode,
          conflictOrganizer: tpl.conflictOrganizer,
          constraintChips: tpl.constraintChips,
          tier: tpl.tier,
          createdAtMin: 0,
          dueAtMin: 60,
          status: 'pending',
        };
        expect(hasAnyValidPlacement(board, probe)).toBe(true);
      }
    }

    const analyst = createInitialSimulation('analyst', makeSeededRng(606));
    const vipTask: CalendarTask = {
      id: 'cal-vip-1',
      app: 'calendar',
      title: 'Board Sync',
      organizer: 'CFO',
      shapeId: 'D2',
      rotation: 0,
      color: 'amber',
      constraintLabel: 'Mon only · Locked',
      allowedDays: [0],
      priority: 'vip',
      rotationLocked: true,
      createdAtMin: 0,
      dueAtMin: 50,
      status: 'pending',
    };
    const normalTask: CalendarTask = {
      ...vipTask,
      id: 'cal-norm-1',
      priority: 'normal',
      rotationLocked: false,
      allowedDays: undefined,
    };

    const normalTask2: CalendarTask = {
      ...normalTask,
      id: 'cal-norm-2',
    };

    const lockedRot = rotateCalendarTask({ ...analyst, tasks: [vipTask] }, vipTask.id);
    expect((lockedRot.state.tasks[0] as CalendarTask).rotation).toBe(0);

    const vipHold = toggleHoldCalendarTask({ ...analyst, tasks: [vipTask] }, vipTask.id);
    expect(vipHold.changed).toBe(false);

    const normHold = toggleHoldCalendarTask(
      { ...analyst, tasks: [normalTask, normalTask2] },
      normalTask.id
    );
    expect(normHold.changed).toBe(true);
    expect(normHold.state.calendarHoldLocked).toBe(true);
    expect((normHold.state.tasks[0] as CalendarTask).dueAtMin).toBe(50);

    const secondHold = toggleHoldCalendarTask(normHold.state, normalTask2.id);
    expect(secondHold.changed).toBe(false);

    const unhold = toggleHoldCalendarTask(normHold.state, normalTask.id);
    expect(unhold.changed).toBe(true);
    expect(unhold.heldTaskId).toBeNull();
    const reholdWhileLocked = toggleHoldCalendarTask(unhold.state, normalTask.id);
    expect(reholdWhileLocked.changed).toBe(false);

    const oob = placeCalendarPiece(
      { ...analyst, stats: { ...analyst.stats, currentStreak: 3 }, tasks: [vipTask] },
      vipTask.id,
      CALENDAR_DAYS,
      0,
      0
    );
    expect(oob.accepted).toBe(false);
    expect(oob.kpiDelta ?? 0).toBe(0);
    expect(oob.state.stats.currentStreak).toBe(3);

    const badDay = placeCalendarPiece(
      { ...analyst, stats: { ...analyst.stats, currentStreak: 3 }, tasks: [vipTask] },
      vipTask.id,
      2,
      0,
      0
    );
    expect(badDay.accepted).toBe(false);
    expect(badDay.kpiDelta).toBe(-2.5);
    expect(badDay.state.stats.currentStreak).toBe(0);
  });

  it('runs a multi-seed soak across all 4 difficulties and 4 modifiers with no NaN, crashes, or cap breaches', () => {
    expect(getTaskComplexityTier('intern', 60)).toBe(1);
    expect(getTaskComplexityTier('intern', 300)).toBe(2);
    expect(getTaskComplexityTier('vp', 200)).toBe(3);

    let seed = 700;
    for (const diff of DIFFICULTY_ORDER) {
      for (const mod of SHIFT_MODIFIER_ORDER) {
        const rng = makeSeededRng(seed++);
        let state = createInitialSimulation(diff, rng, mod);
        if (state.onboardingStep !== 'done') {
          state = { ...state, onboardingStep: 'done' };
        }
        for (let step = 0; step < 80; step += 1) {
          const tick = tickSimulation(state, 5, rng);
          state = tick.state;
          expect(Number.isNaN(state.kpiScore)).toBe(false);
          expect(Number.isNaN(state.stats.score)).toBe(false);
          const qt = state.tools.quick_template;
          expect(qt.runCap).not.toBeNull();
          expect(qt.usesThisRun + qt.charges).toBeLessThanOrEqual(qt.runCap!);
          if (state.phase !== 'active') {
            break;
          }
        }
      }
    }
  });
});
