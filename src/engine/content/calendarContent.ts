import type {
  CalendarBlockColor,
  CalendarBufferMode,
  CalendarTask,
  ComplexityTier,
  DifficultyId,
  PolyominoShapeId,
} from '../../domain/types';

export interface CalendarTemplate {
  templateId: string;
  organizer: string;
  title: string;
  shapeId: PolyominoShapeId;
  color: CalendarBlockColor;
  constraintLabel: string;
  allowedDays?: number[];
  allowedHours?: number[];
  priority?: 'normal' | 'vip';
  rotationLocked?: boolean;
  bufferMode?: CalendarBufferMode;
  conflictOrganizer?: string;
  constraintChips?: string[];
  tier?: ComplexityTier;
  slaMinutes: number;
}

export interface FixedCalendarCellSeed {
  id: string;
  title: string;
  organizer: string;
  color: CalendarBlockColor;
  col: number;
  row: number;
}

const FIXED_INTERN_SEEDS: readonly FixedCalendarCellSeed[] = [
  {
    id: 'fixed-standup',
    title: 'Ops Standup',
    organizer: 'Henry Wong',
    color: 'slate',
    col: 0,
    row: 0,
  },
  {
    id: 'fixed-huddle',
    title: 'Team Triage',
    organizer: 'Henry Wong',
    color: 'slate',
    col: 0,
    row: 1,
  },
  {
    id: 'fixed-vendor',
    title: 'Vendor Review',
    organizer: 'Kevin Okafor',
    color: 'slate',
    col: 1,
    row: 2,
  },
  {
    id: 'fixed-allhands',
    title: 'All-Hands Sync',
    organizer: 'David Park',
    color: 'slate',
    col: 2,
    row: 3,
  },
  {
    id: 'fixed-budget',
    title: 'Budget Check-In',
    organizer: 'Elena Morales',
    color: 'slate',
    col: 3,
    row: 5,
  },
  {
    id: 'fixed-eod',
    title: 'EOD Sync',
    organizer: 'David Park',
    color: 'slate',
    col: 4,
    row: 7,
  },
];

const FIXED_ANALYST_EXTRA_SEEDS: readonly FixedCalendarCellSeed[] = [
  {
    id: 'fixed-exec',
    title: 'Exec Brief',
    organizer: 'David Park',
    color: 'slate',
    col: 2,
    row: 0,
  },
  {
    id: 'fixed-client',
    title: 'Client Sync',
    organizer: 'Rachel Cho',
    color: 'slate',
    col: 4,
    row: 3,
  },
  {
    id: 'fixed-wrap',
    title: 'Ops Wrap',
    organizer: 'Tomoko Sato',
    color: 'slate',
    col: 0,
    row: 7,
  },
];

const FIXED_MANAGER_EXTRA_SEEDS: readonly FixedCalendarCellSeed[] = [
  {
    id: 'fixed-legal',
    title: 'Legal Check',
    organizer: 'Tomoko Sato',
    color: 'slate',
    col: 0,
    row: 6,
  },
  {
    id: 'fixed-qbr',
    title: 'QBR Prep',
    organizer: 'Elena Morales',
    color: 'slate',
    col: 4,
    row: 5,
  },
];

const FIXED_VP_EXTRA_SEEDS: readonly FixedCalendarCellSeed[] = [
  {
    id: 'fixed-infra',
    title: 'Infra Standup',
    organizer: 'Samir Patel',
    color: 'slate',
    col: 3,
    row: 3,
  },
  {
    id: 'fixed-sprint',
    title: 'Sprint Kickoff',
    organizer: 'Derek Huang',
    color: 'slate',
    col: 1,
    row: 0,
  },
];

export function getInitialFixedCalendarCells(
  difficulty: DifficultyId
): readonly FixedCalendarCellSeed[] {
  switch (difficulty) {
    case 'intern':
      return FIXED_INTERN_SEEDS;
    case 'analyst':
      return [...FIXED_INTERN_SEEDS, ...FIXED_ANALYST_EXTRA_SEEDS];
    case 'manager':
      return [
        ...FIXED_INTERN_SEEDS,
        ...FIXED_ANALYST_EXTRA_SEEDS,
        ...FIXED_MANAGER_EXTRA_SEEDS,
      ];
    case 'vp':
      return [
        ...FIXED_INTERN_SEEDS,
        ...FIXED_ANALYST_EXTRA_SEEDS,
        ...FIXED_MANAGER_EXTRA_SEEDS,
        ...FIXED_VP_EXTRA_SEEDS,
      ];
  }
}

export const INITIAL_FIXED_CALENDAR_CELLS: readonly FixedCalendarCellSeed[] =
  getInitialFixedCalendarCells('analyst');

const NO_LUNCH_HOURS = [0, 1, 2, 4, 5, 6, 7];
const MORNING_HOURS = [0, 1, 2, 3];
const AFTERNOON_HOURS = [4, 5, 6, 7];

export const CALENDAR_TEMPLATES: readonly CalendarTemplate[] = [
  // ── Tier 1: Accessible warmup shapes with 1 clear scheduling rule (64–72m) ──
  {
    templateId: 'cal-01',
    organizer: 'Rachel Cho',
    title: 'Northstar Renewal Sprint',
    shapeId: 'D2',
    color: 'blue',
    constraintLabel: 'Avoid 12–1 PM Lunch',
    allowedHours: NO_LUNCH_HOURS,
    constraintChips: ['No 12 PM'],
    priority: 'normal',
    tier: 1,
    slaMinutes: 68,
  },
  {
    templateId: 'cal-02',
    organizer: 'Derek Huang',
    title: 'v4.8 Release War Room',
    shapeId: 'I3',
    color: 'teal',
    constraintLabel: 'Mon–Thu only',
    allowedDays: [0, 1, 2, 3],
    constraintChips: ['Mon–Thu'],
    priority: 'normal',
    tier: 1,
    slaMinutes: 68,
  },
  {
    templateId: 'cal-03',
    organizer: 'Elena Morales',
    title: 'Q3 Close Deep Dive',
    shapeId: 'O',
    color: 'emerald',
    constraintLabel: 'Afternoon (1 PM–5 PM)',
    allowedHours: AFTERNOON_HOURS,
    constraintChips: ['Afternoon 1–5 PM'],
    priority: 'normal',
    tier: 1,
    slaMinutes: 72,
  },
  {
    templateId: 'cal-04',
    organizer: 'Tomoko Sato',
    title: 'Meridian Redline Series',
    shapeId: 'L',
    color: 'indigo',
    constraintLabel: 'Tue–Fri only',
    allowedDays: [1, 2, 3, 4],
    constraintChips: ['Tue–Fri'],
    priority: 'normal',
    tier: 1,
    slaMinutes: 70,
  },
  {
    templateId: 'cal-05',
    organizer: 'Hannah Brooks',
    title: 'Helix Exec Roadshow',
    shapeId: 'J',
    color: 'amber',
    constraintLabel: 'Mon–Wed only',
    allowedDays: [0, 1, 2],
    constraintChips: ['Mon–Wed'],
    priority: 'normal',
    tier: 1,
    slaMinutes: 66,
  },
  {
    templateId: 'cal-15',
    organizer: 'Alex Rivera',
    title: 'Annex B Lock Rekeying',
    shapeId: 'D2',
    color: 'slate',
    constraintLabel: 'Morning (9 AM–1 PM)',
    allowedHours: MORNING_HOURS,
    constraintChips: ['Morning 9–1'],
    priority: 'normal',
    tier: 1,
    slaMinutes: 64,
  },

  // ── Tier 2: Asymmetric tetrominoes, buffers, organizer conflicts, orientation locks (60–68m) ──
  {
    templateId: 'cal-06',
    organizer: 'Samir Patel',
    title: 'Billing DB Architecture',
    shapeId: 'T',
    color: 'teal',
    constraintLabel: 'Mon–Thu · Avoid 12–1 PM Lunch',
    allowedDays: [0, 1, 2, 3],
    allowedHours: NO_LUNCH_HOURS,
    constraintChips: ['Mon–Thu', 'No 12 PM'],
    priority: 'normal',
    tier: 2,
    slaMinutes: 64,
  },
  {
    templateId: 'cal-07',
    organizer: 'Priya Nair',
    title: 'Austin Onboarding Pod',
    shapeId: 'S',
    color: 'emerald',
    constraintLabel: '1h buffer from Fixed holds',
    bufferMode: 'fixed',
    constraintChips: ['Buffer: Fixed'],
    priority: 'normal',
    tier: 2,
    slaMinutes: 64,
  },
  {
    templateId: 'cal-08',
    organizer: 'Natalie Novak',
    title: 'SOC 2 Audit Marathon',
    shapeId: 'I4',
    color: 'rose',
    constraintLabel: 'Mon–Thu · Orientation Locked (4h block)',
    allowedDays: [0, 1, 2, 3],
    rotationLocked: true,
    constraintChips: ['Mon–Thu', 'Locked 0°'],
    priority: 'normal',
    tier: 2,
    slaMinutes: 66,
  },
  {
    templateId: 'cal-09',
    organizer: 'Owen Gallagher',
    title: 'Enterprise QBR Sync',
    shapeId: 'Z',
    color: 'blue',
    constraintLabel: "Avoid Elena Morales's days · No 12 PM",
    conflictOrganizer: 'Elena Morales',
    allowedHours: NO_LUNCH_HOURS,
    constraintChips: ['No Elena', 'No 12 PM'],
    priority: 'normal',
    tier: 2,
    slaMinutes: 62,
  },
  {
    templateId: 'cal-10',
    organizer: 'Jordan Vance',
    title: 'Apex Sev-2 Postmortem',
    shapeId: 'D2',
    color: 'rose',
    constraintLabel: 'Morning (9 AM–1 PM) · Buffer from Fixed holds',
    allowedHours: MORNING_HOURS,
    bufferMode: 'fixed',
    constraintChips: ['Morning 9–1', 'Buffer: Fixed'],
    priority: 'normal',
    tier: 2,
    slaMinutes: 60,
  },
  {
    templateId: 'cal-11',
    organizer: 'Lydia Chen',
    title: 'FY26 Forecast Workshop',
    shapeId: 'L',
    color: 'amber',
    constraintLabel: 'Afternoon (1 PM–5 PM) · Orientation Locked',
    allowedHours: AFTERNOON_HOURS,
    rotationLocked: true,
    constraintChips: ['Afternoon 1–5 PM', 'Locked 0°'],
    priority: 'normal',
    tier: 2,
    slaMinutes: 64,
  },
  {
    templateId: 'cal-12',
    organizer: 'Monica Reyes',
    title: 'Vector Launch Summit',
    shapeId: 'T',
    color: 'indigo',
    constraintLabel: 'Wed–Fri · Avoid 12–1 PM Lunch',
    allowedDays: [2, 3, 4],
    allowedHours: NO_LUNCH_HOURS,
    constraintChips: ['Wed–Fri', 'No 12 PM'],
    priority: 'normal',
    tier: 2,
    slaMinutes: 64,
  },
  {
    templateId: 'cal-13',
    organizer: 'Benji Alvarez',
    title: 'Cobalt SSO Design Block',
    shapeId: 'I3',
    color: 'blue',
    constraintLabel: "Tue–Fri · Locked 3h · Avoid Henry Wong's days",
    allowedDays: [1, 2, 3, 4],
    rotationLocked: true,
    conflictOrganizer: 'Henry Wong',
    constraintChips: ['Tue–Fri', 'Locked 0°', 'No Henry'],
    priority: 'normal',
    tier: 2,
    slaMinutes: 62,
  },
  {
    templateId: 'cal-14',
    organizer: 'Claire Beaumont',
    title: 'EMEA Demand Planning',
    shapeId: 'O',
    color: 'amber',
    constraintLabel: 'Mon–Thu · Buffer from Fixed holds',
    allowedDays: [0, 1, 2, 3],
    bufferMode: 'fixed',
    constraintChips: ['Mon–Thu', 'Buffer: Fixed'],
    priority: 'normal',
    tier: 2,
    slaMinutes: 66,
  },

  // ── Tier 3: Pentominoes (P5/U5/W5), strict buffers, VIP executive deadlines (48–62m) ──
  {
    templateId: 'cal-16',
    organizer: 'Elena Morales',
    title: 'Mercer #R-309 Handover',
    shapeId: 'L',
    color: 'rose',
    constraintLabel: "VIP · Avoid David Park's days · No 12 PM",
    priority: 'vip',
    conflictOrganizer: 'David Park',
    allowedHours: NO_LUNCH_HOURS,
    constraintChips: ['VIP', 'No David', 'No 12 PM'],
    tier: 3,
    slaMinutes: 52,
  },
  {
    templateId: 'cal-17',
    organizer: 'David Park',
    title: 'Board Strategy Deep Dive',
    shapeId: 'P5',
    color: 'rose',
    constraintLabel: 'VIP · Mon–Thu · Avoid 12–1 PM Lunch',
    priority: 'vip',
    allowedDays: [0, 1, 2, 3],
    allowedHours: NO_LUNCH_HOURS,
    constraintChips: ['VIP', 'Mon–Thu', 'No 12 PM'],
    tier: 3,
    slaMinutes: 54,
  },
  {
    templateId: 'cal-18',
    organizer: 'Hannah Brooks',
    title: 'Apex Enterprise Close',
    shapeId: 'U5',
    color: 'amber',
    constraintLabel: 'VIP · Afternoon (1 PM–5 PM)',
    priority: 'vip',
    allowedHours: AFTERNOON_HOURS,
    constraintChips: ['VIP', 'Afternoon 1–5 PM'],
    tier: 3,
    slaMinutes: 52,
  },
  {
    templateId: 'cal-19',
    organizer: 'Marcus Webb',
    title: 'Zero-Trust PenTest Window',
    shapeId: 'W5',
    color: 'indigo',
    constraintLabel: 'Tue–Fri · Avoid 12–1 PM Lunch',
    priority: 'normal',
    allowedDays: [1, 2, 3, 4],
    allowedHours: NO_LUNCH_HOURS,
    constraintChips: ['Tue–Fri', 'No 12 PM'],
    tier: 3,
    slaMinutes: 60,
  },
  {
    templateId: 'cal-20',
    organizer: 'Rachel Cho',
    title: 'CEO Escalation War Room',
    shapeId: 'I4',
    color: 'rose',
    constraintLabel: "VIP · Locked 4h · Avoid Elena Morales's days",
    priority: 'vip',
    rotationLocked: true,
    conflictOrganizer: 'Elena Morales',
    constraintChips: ['VIP', 'Locked 0°', 'No Elena'],
    tier: 3,
    slaMinutes: 48,
  },
  {
    templateId: 'cal-21',
    organizer: 'Samir Patel',
    title: 'Core Billing Failover Drill',
    shapeId: 'P5',
    color: 'teal',
    constraintLabel: 'Mon–Thu · Buffer from Fixed holds',
    priority: 'normal',
    allowedDays: [0, 1, 2, 3],
    bufferMode: 'fixed',
    constraintChips: ['Mon–Thu', 'Buffer: Fixed'],
    tier: 3,
    slaMinutes: 62,
  },
  {
    templateId: 'cal-22',
    organizer: 'Tomoko Sato',
    title: 'Quiet Focus: M&A Redlines',
    shapeId: 'S',
    color: 'emerald',
    constraintLabel: '1h Buffer (Any meeting) · Avoid 12–1 PM Lunch',
    priority: 'normal',
    bufferMode: 'any',
    allowedHours: NO_LUNCH_HOURS,
    constraintChips: ['1h Buffer', 'No 12 PM'],
    tier: 3,
    slaMinutes: 60,
  },
];

export function createOnboardingCalendarTask(id: string, createdAtMin: number): CalendarTask {
  return {
    id,
    app: 'calendar',
    organizer: 'Henry Wong',
    title: 'Day 1 Onboarding Series',
    shapeId: 'L',
    color: 'teal',
    rotation: 0,
    constraintLabel: 'Any open Mon–Fri slot (Press R to rotate)',
    constraintChips: ['Any Open Slot'],
    priority: 'normal',
    tier: 1,
    createdAtMin,
    dueAtMin: createdAtMin + 120,
    status: 'pending',
  };
}
