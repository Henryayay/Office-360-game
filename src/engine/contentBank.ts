import type {
  CalendarEvent,
  CalendarTask,
  ChatReplyOption,
  ChatTask,
  MailTask,
  SheetColumn,
  SheetDefect,
  SheetReferenceKey,
  SheetTask,
} from '../domain/types';

export interface MailTemplate {
  templateId: string;
  from: string;
  fromRole: string;
  subject: string;
  incomingBody: string;
  replyTemplate: string;
  importance: 'normal' | 'high';
  slaMinutes: number;
}

export interface SheetTemplate {
  templateId: string;
  fileName: string;
  sheetTab: string;
  title: string;
  columns: SheetColumn[];
  rows: Record<string, string | number>[];
  defects: Omit<SheetDefect, 'fixed'>[];
  referenceKey: SheetReferenceKey;
  slaMinutes: number;
}

export interface CalendarTemplate {
  templateId: string;
  organizer: string;
  title: string;
  durationSlots: 1 | 2 | 3;
  earliestSlot: number;
  latestSlot: number;
  constraintText: string;
  attendeeBusySlots: number[];
  slaMinutes: number;
}

export interface ChatTriageTemplate {
  templateId: string;
  sender: string;
  senderRole: string;
  message: string;
  replies: ChatReplyOption[];
  slaMinutes: number;
}

export interface CrossAppPromptTemplate {
  templateId: string;
  sender: string;
  senderRole: string;
  buildMessage: (sheetFile: string, metricLabel: string) => string;
  slaMinutes: number;
}

export const INITIAL_FIXED_CALENDAR_EVENTS: readonly CalendarEvent[] = [
  {
    id: 'fixed-standup',
    title: 'Daily Ops Standup',
    startSlot: 0,
    durationSlots: 1,
    category: 'fixed',
    organizer: 'Sarah Lin',
  },
  {
    id: 'fixed-lunch',
    title: 'Lunch Hold',
    startSlot: 6,
    durationSlots: 2,
    category: 'fixed',
    organizer: 'Calendar Policy',
  },
  {
    id: 'fixed-eod',
    title: 'EOD Handoff Sync',
    startSlot: 15,
    durationSlots: 1,
    category: 'fixed',
    organizer: 'David Park',
  },
];

export const ONBOARDING_NOTEPAD_TEXT = `DAY 1 ONBOARDING CHECKLIST — WORKHUB 365
----------------------------------------
Welcome aboard. Complete these 4 tasks in order:

1. OUTLOOK MAIL [Alt+1]
   Reply to Sarah Lin's welcome email accurately.

2. EXCEL SHEETS [Alt+2]
   Open Q3_APAC_Summary.xlsx and fix the highlighted Total cell.

3. CALENDAR [Alt+3]
   Place Sarah's 1:1 check-in into an open morning slot.

4. TEAMS CHAT [Alt+4]
   Answer Sarah's message using the verified figure from Sheets.

Shortcuts: Alt+1..6 focus apps | Ctrl+Tab cycles windows`;

export const DEFAULT_NOTEPAD_TEXT = `SHIFT NOTES — WORKHUB 365
-------------------------
- Keep pending backlog below threshold to protect KPI.
- High-importance mail and cross-app chat carry heavier SLA penalties.
- Build streaks to charge Do Not Disturb and Quick Template.
- Watch for IT Windows Update popups and postpone before forced reboot.

Shortcuts: Alt+1..6 focus apps | Ctrl+Tab cycles windows`;

export const MAIL_TEMPLATES: readonly MailTemplate[] = [
  {
    templateId: 'mail-01',
    from: 'Rachel Cho',
    fromRole: 'Account Director',
    subject: 'RE: Northstar renewal pricing confirmation',
    incomingBody:
      'Northstar procurement asked if our revised enterprise tier lock still holds through Friday at 5 PM. Can you confirm so I can send the order form?',
    replyTemplate:
      'Hi Rachel, confirmed that the revised enterprise pricing holds through Friday at 5 PM. Please send the order form once procurement approves.',
    importance: 'high',
    slaMinutes: 55,
  },
  {
    templateId: 'mail-02',
    from: 'Marcus Webb',
    fromRole: 'IT Security',
    subject: 'Action Required: Quarterly VPN certificate rotation',
    incomingBody:
      'Your workstation certificate rotates tonight at 11 PM. Reply to confirm your local key sync completed without warnings.',
    replyTemplate:
      'Hi Marcus, I verified the VPN profile on my workstation and confirmed the new certificate synced cleanly with zero warnings.',
    importance: 'normal',
    slaMinutes: 70,
  },
  {
    templateId: 'mail-03',
    from: 'Elena Morales',
    fromRole: 'Finance Controller',
    subject: 'Vendor invoice #44821 approval sign-off',
    incomingBody:
      'Accounts payable needs confirmation that CloudRoute delivered all Phase 2 milestones before releasing the $18,400 payment.',
    replyTemplate:
      'Hi Elena, confirming CloudRoute completed all Phase 2 deliverables and passed QA review. You are cleared to release invoice #44821.',
    importance: 'high',
    slaMinutes: 50,
  },
  {
    templateId: 'mail-04',
    from: 'Derek Huang',
    fromRole: 'Product Manager',
    subject: 'Release notes review for v4.8 hotfix',
    incomingBody:
      'Support wants a quick confirmation that the billing export bug fix is included in tonight’s v4.8 hotfix build.',
    replyTemplate:
      'Hi Derek, the billing export fix is merged and verified in the v4.8 release branch. Support can share the updated notes with affected accounts.',
    importance: 'normal',
    slaMinutes: 65,
  },
  {
    templateId: 'mail-05',
    from: 'Priya Nair',
    fromRole: 'People Operations',
    subject: 'New hire equipment shipping address verification',
    incomingBody:
      'Our Austin analyst starts Monday and the laptop courier needs confirmation on whether to ship to the regional office or home address.',
    replyTemplate:
      'Hi Priya, please route the laptop shipment to the Austin regional office reception desk so IT can finish onboarding setup before Monday morning.',
    importance: 'normal',
    slaMinutes: 75,
  },
  {
    templateId: 'mail-06',
    from: 'Tomoko Sato',
    fromRole: 'Legal Counsel',
    subject: 'URGENT: MSA redline turnaround for Meridian Corp',
    incomingBody:
      'Meridian accepted our liability cap but asked for 45-day payment terms instead of 30. Do we approve 45-day net terms on this deal?',
    replyTemplate:
      'Hi Tomoko, finance approved net-45 payment terms for Meridian Corp on a two-year commitment. Please circulate the clean execution copy today.',
    importance: 'high',
    slaMinutes: 45,
  },
  {
    templateId: 'mail-07',
    from: 'Owen Gallagher',
    fromRole: 'Customer Success',
    subject: 'QBR slide deck data cutoff time',
    incomingBody:
      'My enterprise pod needs to know when the usage metrics table freezes so we do not pull mismatched numbers into Thursday’s client decks.',
    replyTemplate:
      'Hi Owen, usage metrics freeze tonight at 6 PM Eastern. Any charts pulled after that cutoff will match the executive dashboard automatically.',
    importance: 'normal',
    slaMinutes: 65,
  },
  {
    templateId: 'mail-08',
    from: 'Hannah Brooks',
    fromRole: 'VP Sales',
    subject: 'Executive briefing status for Helix Logistics',
    incomingBody:
      'I am stepping into the Helix call in twenty minutes. Confirm whether implementation has signed off on the October go-live date.',
    replyTemplate:
      'Hi Hannah, implementation confirmed the October 14 go-live date is green with all three integration milestones already tracking ahead of schedule.',
    importance: 'high',
    slaMinutes: 45,
  },
  {
    templateId: 'mail-09',
    from: 'Kevin Okafor',
    fromRole: 'Procurement Lead',
    subject: 'Office supply restock order confirmation',
    incomingBody:
      'Facilities submitted the monthly monitor arm and dock order for Floor 4. Please confirm this aligns with the approved Q3 workspace budget.',
    replyTemplate:
      'Hi Kevin, the Floor 4 hardware restock falls within our approved Q3 workspace budget. Please proceed with the standard vendor purchase order.',
    importance: 'normal',
    slaMinutes: 75,
  },
  {
    templateId: 'mail-10',
    from: 'Claire Beaumont',
    fromRole: 'Marketing Ops',
    subject: 'Webinar lead routing rule change',
    incomingBody:
      'Can we route EMEA webinar attendees directly to the London SDR queue starting tomorrow morning, or keep manual triage through Friday?',
    replyTemplate:
      'Hi Claire, go ahead and enable direct routing to the London SDR queue tomorrow morning. Send me the first-day conversion check before lunch.',
    importance: 'normal',
    slaMinutes: 65,
  },
  {
    templateId: 'mail-11',
    from: 'Samir Patel',
    fromRole: 'Data Engineering',
    subject: 'Warehouse maintenance window approval',
    incomingBody:
      'We need a 20-minute read-only freeze at 8 PM tonight to rebuild the billing partition indexes. Does operations approve that window?',
    replyTemplate:
      'Hi Samir, operations approves the 8 PM read-only maintenance window. Please post a quick notice in the ops channel ten minutes before starting.',
    importance: 'normal',
    slaMinutes: 60,
  },
  {
    templateId: 'mail-12',
    from: 'Natalie Novak',
    fromRole: 'Compliance Auditor',
    subject: 'SOC 2 access review evidence request',
    incomingBody:
      'We still need confirmation that terminated contractor accounts from last month were revoked across both WorkHub and production SSO.',
    replyTemplate:
      'Hi Natalie, all terminated contractor accounts were revoked in WorkHub and SSO on the first of the month. The export log is uploaded in the audit folder.',
    importance: 'high',
    slaMinutes: 50,
  },
  {
    templateId: 'mail-13',
    from: 'Benji Alvarez',
    fromRole: 'Solutions Architect',
    subject: 'Sandbox tenant extension for Cobalt Health',
    incomingBody:
      'Cobalt Health requested a 14-day sandbox extension while their security team finishes SSO testing. Are we clear to extend without billing?',
    replyTemplate:
      'Hi Benji, please extend the Cobalt Health sandbox by 14 days at no cost and tag the renewal owner so we track their security sign-off closely.',
    importance: 'normal',
    slaMinutes: 70,
  },
  {
    templateId: 'mail-14',
    from: 'Grace Lindqvist',
    fromRole: 'Regional Ops Lead',
    subject: 'Stockholm summit travel budget cap',
    incomingBody:
      'Four team leads are booking flights this afternoon. Confirm the per-person hotel and airfare cap before they submit Concur requests.',
    replyTemplate:
      'Hi Grace, the approved Stockholm summit travel cap is $2,100 per person for flights and hotel combined. Any exceptions require director pre-approval.',
    importance: 'normal',
    slaMinutes: 65,
  },
  {
    templateId: 'mail-15',
    from: 'Jordan Vance',
    fromRole: 'Support Escalation Mgr',
    subject: 'PRIORITY: Sev-2 status update for Apex Financial',
    incomingBody:
      'Apex Financial asked for an official ETA on the webhook retry queue backlog before their trading desk opens in London.',
    replyTemplate:
      'Hi Jordan, engineering cleared 80 percent of the retry queue and expects full recovery within 25 minutes. Please send Apex a follow-up at the top of the hour.',
    importance: 'high',
    slaMinutes: 45,
  },
  {
    templateId: 'mail-16',
    from: 'Lydia Chen',
    fromRole: 'FP&A Manager',
    subject: 'Headcount backfill requisition #R-309',
    incomingBody:
      'Confirm whether the open Business Systems Analyst role should be budgeted under Operations or Shared IT for the Q4 forecast.',
    replyTemplate:
      'Hi Lydia, please keep requisition #R-309 budgeted under Operations for Q4. Shared IT will absorb only the licensing cost for the new seat.',
    importance: 'normal',
    slaMinutes: 70,
  },
  {
    templateId: 'mail-17',
    from: 'Arthur Pendelton',
    fromRole: 'Facilities Manager',
    subject: 'Badge access list for Saturday server migration',
    incomingBody:
      'Building security needs confirmation of weekend floor access for the three infrastructure engineers assisting with rack cabling.',
    replyTemplate:
      'Hi Arthur, weekend badge access is approved for all three infrastructure engineers from 8 AM to 4 PM Saturday. Security can sign them in at Lobby A.',
    importance: 'normal',
    slaMinutes: 75,
  },
  {
    templateId: 'mail-18',
    from: 'Monica Reyes',
    fromRole: 'Partner Alliances',
    subject: 'Co-marketing press release final sign-off',
    incomingBody:
      'Vector Cloud wants to publish our joint integration announcement at 9 AM tomorrow. Confirm our executive quote is cleared for release.',
    replyTemplate:
      'Hi Monica, communications and legal both cleared the executive quote for tomorrow morning. Vector Cloud has the green light to schedule the release.',
    importance: 'high',
    slaMinutes: 50,
  },
  {
    templateId: 'mail-19',
    from: 'Trevor Knox',
    fromRole: 'Revenue Operations',
    subject: 'Territory reassignment effective date',
    incomingBody:
      'Should the Midwest mid-market account transfer take effect immediately in CRM or wait until the first business day of next month?',
    replyTemplate:
      'Hi Trevor, please hold the Midwest account transfer until the first business day of next month so active pipeline credit stays clean for this close.',
    importance: 'normal',
    slaMinutes: 65,
  },
];

export const SHEET_TEMPLATES: readonly SheetTemplate[] = [
  {
    templateId: 'sheet-01',
    fileName: 'Q3_Revenue_Rollup.xlsx',
    sheetTab: 'Regional_Summary',
    title: 'Q3 Regional Revenue Rollup',
    columns: [
      { key: 'region', label: 'Region', align: 'left' },
      { key: 'jul', label: 'July', align: 'right' },
      { key: 'aug', label: 'August', align: 'right' },
      { key: 'sep', label: 'September', align: 'right' },
      { key: 'total', label: 'Q3 Total', align: 'right' },
    ],
    rows: [
      { region: 'North America', jul: '$142,000', aug: '$151,000', sep: '$159,000', total: '$452,000' },
      { region: 'EMEA', jul: '$98,500', aug: '$104,000', sep: '$112,500', total: '$305,000' },
      { region: 'APAC', jul: '$64,000', aug: '$71,000', sep: '$75,000', total: '$210,000' },
      { region: 'Grand Total', jul: '$304,500', aug: '$326,000', sep: '$346,500', total: '$977,000' },
    ],
    defects: [
      {
        rowIndex: 1,
        colKey: 'total',
        currentValue: '$305,000',
        expectedValue: '$315,000',
        formulaHint: '=SUM(B2:D2) -> 98,500 + 104,000 + 112,500',
        issueLabel: 'EMEA Q3 Total understated by $10,000',
      },
    ],
    referenceKey: {
      label: 'Q3 Grand Total Revenue',
      cellRef: 'E4',
      value: '$977,000',
    },
    slaMinutes: 85,
  },
  {
    templateId: 'sheet-02',
    fileName: 'Cloud_Spend_Oct.xlsx',
    sheetTab: 'Infra_Budget',
    title: 'October Cloud Infrastructure Spend',
    columns: [
      { key: 'service', label: 'Service', align: 'left' },
      { key: 'budget', label: 'Budget', align: 'right' },
      { key: 'actual', label: 'Actual', align: 'right' },
      { key: 'variance', label: 'Variance', align: 'right' },
    ],
    rows: [
      { service: 'Compute Cluster', budget: '$42,000', actual: '$45,500', variance: '$3,500' },
      { service: 'Managed Database', budget: '$28,000', actual: '$26,200', variance: '-$1,800' },
      { service: 'Object Storage', budget: '$14,500', actual: '$15,100', variance: '$600' },
      { service: 'Total Spend', budget: '$84,500', actual: '$82,800', variance: '$2,300' },
    ],
    defects: [
      {
        rowIndex: 3,
        colKey: 'actual',
        currentValue: '$82,800',
        expectedValue: '$86,800',
        formulaHint: '=SUM(C1:C3) -> 45,500 + 26,200 + 15,100',
        issueLabel: 'Total Actual Spend sum mismatch',
      },
    ],
    referenceKey: {
      label: 'October Total Cloud Budget',
      cellRef: 'B4',
      value: '$84,500',
    },
    slaMinutes: 85,
  },
  {
    templateId: 'sheet-03',
    fileName: 'Headcount_Plan_FY26.xlsx',
    sheetTab: 'Department_HC',
    title: 'FY26 Active Headcount Reconciliation',
    columns: [
      { key: 'dept', label: 'Department', align: 'left' },
      { key: 'current', label: 'Current', align: 'right' },
      { key: 'open', label: 'Open Reqs', align: 'right' },
      { key: 'target', label: 'Target HC', align: 'right' },
    ],
    rows: [
      { dept: 'Engineering', current: 64, open: 8, target: 72 },
      { dept: 'Operations', current: 31, open: 5, target: 34 },
      { dept: 'Sales', current: 45, open: 6, target: 51 },
      { dept: 'Total Company', current: 140, open: 19, target: 159 },
    ],
    defects: [
      {
        rowIndex: 1,
        colKey: 'target',
        currentValue: 34,
        expectedValue: 36,
        formulaHint: '=B2+C2 -> 31 + 5',
        issueLabel: 'Operations Target HC formula off by 2',
      },
    ],
    referenceKey: {
      label: 'Total Company Target Headcount',
      cellRef: 'D4',
      value: '159',
    },
    slaMinutes: 80,
  },
  {
    templateId: 'sheet-04',
    fileName: 'Support_SLA_Weekly.xlsx',
    sheetTab: 'Ticket_Volume',
    title: 'Weekly Support Ticket Closure Audit',
    columns: [
      { key: 'tier', label: 'Queue Tier', align: 'left' },
      { key: 'opened', label: 'Opened', align: 'right' },
      { key: 'closed', label: 'Closed', align: 'right' },
      { key: 'backlog', label: 'Net Backlog', align: 'right' },
    ],
    rows: [
      { tier: 'Tier 1 General', opened: 420, closed: 395, backlog: 25 },
      { tier: 'Tier 2 Billing', opened: 185, closed: 171, backlog: 14 },
      { tier: 'Tier 3 Escalations', opened: 64, closed: 52, backlog: 18 },
      { tier: 'All Queues', opened: 669, closed: 618, backlog: 51 },
    ],
    defects: [
      {
        rowIndex: 2,
        colKey: 'backlog',
        currentValue: 18,
        expectedValue: 12,
        formulaHint: '=B3-C3 -> 64 - 52',
        issueLabel: 'Tier 3 Net Backlog miscalculated',
      },
    ],
    referenceKey: {
      label: 'All Queues Opened Tickets',
      cellRef: 'B4',
      value: '669',
    },
    slaMinutes: 80,
  },
  {
    templateId: 'sheet-05',
    fileName: 'Marketing_Campaign_ROI.xlsx',
    sheetTab: 'Q3_Channels',
    title: 'Q3 Marketing Spend & Pipeline Audit',
    columns: [
      { key: 'channel', label: 'Channel', align: 'left' },
      { key: 'spend', label: 'Spend', align: 'right' },
      { key: 'leads', label: 'MQLs', align: 'right' },
      { key: 'pipeline', label: 'Pipeline', align: 'right' },
    ],
    rows: [
      { channel: 'Paid Search', spend: '$32,000', leads: 240, pipeline: '$210,000' },
      { channel: 'Field Events', spend: '$48,000', leads: 165, pipeline: '$315,000' },
      { channel: 'Partner Co-Op', spend: '$19,500', leads: 110, pipeline: '$145,000' },
      { channel: 'Total Q3', spend: '$94,500', leads: 515, pipeline: '$670,000' },
    ],
    defects: [
      {
        rowIndex: 3,
        colKey: 'spend',
        currentValue: '$94,500',
        expectedValue: '$99,500',
        formulaHint: '=SUM(B1:B3) -> 32,000 + 48,000 + 19,500',
        issueLabel: 'Total Q3 Spend missing $5,000',
      },
    ],
    referenceKey: {
      label: 'Total Q3 Marketing Pipeline',
      cellRef: 'D4',
      value: '$670,000',
    },
    slaMinutes: 85,
  },
  {
    templateId: 'sheet-06',
    fileName: 'Enterprise_Renewals_Q4.xlsx',
    sheetTab: 'Forecast',
    title: 'Q4 Enterprise Renewal Book',
    columns: [
      { key: 'account', label: 'Account', align: 'left' },
      { key: 'arr', label: 'Base ARR', align: 'right' },
      { key: 'upsell', label: 'Expansion', align: 'right' },
      { key: 'newArr', label: 'Renewal Total', align: 'right' },
    ],
    rows: [
      { account: 'Northstar Bio', arr: '$120,000', upsell: '$24,000', newArr: '$144,000' },
      { account: 'Helix Logistics', arr: '$95,000', upsell: '$15,000', newArr: '$105,000' },
      { account: 'Meridian Corp', arr: '$150,000', upsell: '$30,000', newArr: '$180,000' },
      { account: 'Book Total', arr: '$365,000', upsell: '$69,000', newArr: '$434,000' },
    ],
    defects: [
      {
        rowIndex: 1,
        colKey: 'newArr',
        currentValue: '$105,000',
        expectedValue: '$110,000',
        formulaHint: '=B2+C2 -> 95,000 + 15,000',
        issueLabel: 'Helix Logistics Renewal Total incorrect',
      },
    ],
    referenceKey: {
      label: 'Q4 Enterprise Renewal Book Total',
      cellRef: 'D4',
      value: '$434,000',
    },
    slaMinutes: 85,
  },
  {
    templateId: 'sheet-07',
    fileName: 'Hardware_Inventory_HQ.xlsx',
    sheetTab: 'Asset_Count',
    title: 'HQ Laptop & Monitor Inventory Audit',
    columns: [
      { key: 'item', label: 'Asset Type', align: 'left' },
      { key: 'assigned', label: 'Assigned', align: 'right' },
      { key: 'spare', label: 'In Stock', align: 'right' },
      { key: 'total', label: 'Total Units', align: 'right' },
    ],
    rows: [
      { item: '14-inch Laptops', assigned: 118, spare: 14, total: 132 },
      { item: '27-inch Monitors', assigned: 210, spare: 22, total: 232 },
      { item: 'USB-C Docks', assigned: 145, spare: 19, total: 160 },
      { item: 'Combined Assets', assigned: 473, spare: 55, total: 528 },
    ],
    defects: [
      {
        rowIndex: 2,
        colKey: 'total',
        currentValue: 160,
        expectedValue: 164,
        formulaHint: '=B3+C3 -> 145 + 19',
        issueLabel: 'USB-C Docks Total Units off by 4',
      },
    ],
    referenceKey: {
      label: 'Combined HQ Hardware Assets',
      cellRef: 'D4',
      value: '528',
    },
    slaMinutes: 80,
  },
  {
    templateId: 'sheet-08',
    fileName: 'Travel_Expense_Sep.xlsx',
    sheetTab: 'Reimbursements',
    title: 'September Regional Travel Expenses',
    columns: [
      { key: 'office', label: 'Office', align: 'left' },
      { key: 'airfare', label: 'Airfare', align: 'right' },
      { key: 'lodging', label: 'Lodging', align: 'right' },
      { key: 'total', label: 'Total', align: 'right' },
    ],
    rows: [
      { office: 'New York', airfare: '$11,400', lodging: '$8,600', total: '$20,000' },
      { office: 'Chicago', airfare: '$7,200', lodging: '$5,400', total: '$12,600' },
      { office: 'London', airfare: '$9,800', lodging: '$7,900', total: '$17,700' },
      { office: 'All Offices', airfare: '$28,400', lodging: '$20,900', total: '$50,300' },
    ],
    defects: [
      {
        rowIndex: 3,
        colKey: 'lodging',
        currentValue: '$20,900',
        expectedValue: '$21,900',
        formulaHint: '=SUM(C1:C3) -> 8,600 + 5,400 + 7,900',
        issueLabel: 'All Offices Lodging sum understated by $1,000',
      },
    ],
    referenceKey: {
      label: 'September Total Travel Expense',
      cellRef: 'D4',
      value: '$50,300',
    },
    slaMinutes: 85,
  },
  {
    templateId: 'sheet-09',
    fileName: 'SaaS_License_Audit.xlsx',
    sheetTab: 'Annual_Seats',
    title: 'Annual Software License Seat Audit',
    columns: [
      { key: 'vendor', label: 'Vendor', align: 'left' },
      { key: 'seats', label: 'Seats', align: 'right' },
      { key: 'unitCost', label: 'Annual / Seat', align: 'right' },
      { key: 'annual', label: 'Annual Cost', align: 'right' },
    ],
    rows: [
      { vendor: 'WorkHub Suite', seats: 150, unitCost: '$240', annual: '$36,000' },
      { vendor: 'Figma Org', seats: 30, unitCost: '$540', annual: '$16,200' },
      { vendor: 'CRM Enterprise', seats: 60, unitCost: '$900', annual: '$52,000' },
      { vendor: 'Total Annual', seats: 240, unitCost: '-', annual: '$106,200' },
    ],
    defects: [
      {
        rowIndex: 2,
        colKey: 'annual',
        currentValue: '$52,000',
        expectedValue: '$54,000',
        formulaHint: '=B3*C3 -> 60 * 900',
        issueLabel: 'CRM Enterprise Annual Cost formula error',
      },
    ],
    referenceKey: {
      label: 'Total Annual SaaS License Cost',
      cellRef: 'D4',
      value: '$106,200',
    },
    slaMinutes: 90,
  },
  {
    templateId: 'sheet-10',
    fileName: 'Payroll_Overtime_Oct.xlsx',
    sheetTab: 'Shift_Hours',
    title: 'October Support Shift Overtime Hours',
    columns: [
      { key: 'pod', label: 'Support Pod', align: 'left' },
      { key: 'week1', label: 'Week 1', align: 'right' },
      { key: 'week2', label: 'Week 2', align: 'right' },
      { key: 'total', label: 'Total Hrs', align: 'right' },
    ],
    rows: [
      { pod: 'East Desk', week1: 24, week2: 18, total: 42 },
      { pod: 'Central Desk', week1: 16, week2: 21, total: 37 },
      { pod: 'West Desk', week1: 19, week2: 15, total: 34 },
      { pod: 'Combined Pods', week1: 59, week2: 54, total: 109 },
    ],
    defects: [
      {
        rowIndex: 3,
        colKey: 'total',
        currentValue: 109,
        expectedValue: 113,
        formulaHint: '=SUM(D1:D3) -> 42 + 37 + 34',
        issueLabel: 'Combined Pods Total Hours off by 4',
      },
    ],
    referenceKey: {
      label: 'Week 1 Combined Overtime Hours',
      cellRef: 'B4',
      value: '59',
    },
    slaMinutes: 80,
  },
];

export const CALENDAR_TEMPLATES: readonly CalendarTemplate[] = [
  {
    templateId: 'cal-01',
    organizer: 'Rachel Cho',
    title: 'Northstar Renewal Prep',
    durationSlots: 1,
    earliestSlot: 1,
    latestSlot: 6,
    constraintText: 'Morning window (9:30 AM - 12:00 PM), 30 min',
    attendeeBusySlots: [2, 4],
    slaMinutes: 70,
  },
  {
    templateId: 'cal-02',
    organizer: 'Derek Huang',
    title: 'v4.8 Release Go/No-Go',
    durationSlots: 2,
    earliestSlot: 2,
    latestSlot: 6,
    constraintText: 'Pre-lunch (10:00 AM - 12:00 PM), 60 min',
    attendeeBusySlots: [5],
    slaMinutes: 75,
  },
  {
    templateId: 'cal-03',
    organizer: 'Elena Morales',
    title: 'Q3 Close Variance Review',
    durationSlots: 2,
    earliestSlot: 8,
    latestSlot: 14,
    constraintText: 'Afternoon (1:00 PM - 4:00 PM), 60 min',
    attendeeBusySlots: [10, 11],
    slaMinutes: 75,
  },
  {
    templateId: 'cal-04',
    organizer: 'Tomoko Sato',
    title: 'Meridian Redline Sign-Off',
    durationSlots: 1,
    earliestSlot: 8,
    latestSlot: 15,
    constraintText: 'Afternoon before 4:30 PM, 30 min',
    attendeeBusySlots: [8, 12],
    slaMinutes: 65,
  },
  {
    templateId: 'cal-05',
    organizer: 'Hannah Brooks',
    title: 'Helix Exec Briefing Dry Run',
    durationSlots: 1,
    earliestSlot: 1,
    latestSlot: 5,
    constraintText: 'Before 11:30 AM, 30 min',
    attendeeBusySlots: [1, 3],
    slaMinutes: 60,
  },
  {
    templateId: 'cal-06',
    organizer: 'Samir Patel',
    title: 'Billing DB Maintenance Sync',
    durationSlots: 2,
    earliestSlot: 9,
    latestSlot: 15,
    constraintText: 'Between 1:30 PM and 4:30 PM, 60 min',
    attendeeBusySlots: [9, 13],
    slaMinutes: 75,
  },
  {
    templateId: 'cal-07',
    organizer: 'Priya Nair',
    title: 'Austin Onboarding Kickoff',
    durationSlots: 1,
    earliestSlot: 2,
    latestSlot: 6,
    constraintText: '10:00 AM - 12:00 PM, 30 min',
    attendeeBusySlots: [2, 3],
    slaMinutes: 70,
  },
  {
    templateId: 'cal-08',
    organizer: 'Natalie Novak',
    title: 'SOC 2 Evidence Walkthrough',
    durationSlots: 3,
    earliestSlot: 8,
    latestSlot: 15,
    constraintText: 'Afternoon block (1:00 PM - 4:30 PM), 90 min',
    attendeeBusySlots: [8, 14],
    slaMinutes: 85,
  },
  {
    templateId: 'cal-09',
    organizer: 'Owen Gallagher',
    title: 'Enterprise QBR Calibration',
    durationSlots: 2,
    earliestSlot: 1,
    latestSlot: 6,
    constraintText: 'Morning before lunch (9:30 AM - 12:00 PM), 60 min',
    attendeeBusySlots: [4, 5],
    slaMinutes: 75,
  },
  {
    templateId: 'cal-10',
    organizer: 'Jordan Vance',
    title: 'Apex Sev-2 Postmortem',
    durationSlots: 1,
    earliestSlot: 10,
    latestSlot: 15,
    constraintText: '2:00 PM - 4:30 PM, 30 min',
    attendeeBusySlots: [10, 11, 14],
    slaMinutes: 65,
  },
  {
    templateId: 'cal-11',
    organizer: 'Lydia Chen',
    title: 'Q4 Headcount Forecast Check',
    durationSlots: 1,
    earliestSlot: 8,
    latestSlot: 13,
    constraintText: '1:00 PM - 3:30 PM, 30 min',
    attendeeBusySlots: [9, 10],
    slaMinutes: 70,
  },
  {
    templateId: 'cal-12',
    organizer: 'Monica Reyes',
    title: 'Vector Cloud Launch Comms',
    durationSlots: 2,
    earliestSlot: 10,
    latestSlot: 15,
    constraintText: '2:00 PM - 4:30 PM, 60 min',
    attendeeBusySlots: [12],
    slaMinutes: 75,
  },
];

export const CHAT_TRIAGE_TEMPLATES: readonly ChatTriageTemplate[] = [
  {
    templateId: 'chat-01',
    sender: 'Benji Alvarez',
    senderRole: 'Solutions Architect',
    message:
      'Client is asking if they can bypass SSO for their CFO account during the pilot. Should I say yes?',
    replies: [
      {
        id: 'c01-a',
        text: 'No, enforce SSO across all pilot accounts per security policy and offer a 10-minute setup call.',
        quality: 'optimal',
        responseText: 'Good call. Sending them the SSO setup invite now.',
      },
      {
        id: 'c01-b',
        text: 'Let me check with IT security later this week and get back to you.',
        quality: 'neutral',
        responseText: 'Okay, I will tell them we are still checking.',
      },
      {
        id: 'c01-c',
        text: 'Sure, share a temporary local admin password in chat so they can log in fast.',
        quality: 'blunder',
        responseText: 'Wait—InfoSec just flagged that in audit logs. Not good.',
      },
    ],
    slaMinutes: 45,
  },
  {
    templateId: 'chat-02',
    sender: 'Claire Beaumont',
    senderRole: 'Marketing Ops',
    message:
      'Our webinar email blast went out with a broken UTM link for 3 minutes before we paused it. Do we resend to everyone?',
    replies: [
      {
        id: 'c02-a',
        text: 'Resend the entire blast immediately so nobody notices.',
        quality: 'blunder',
        responseText: 'Double-emailing 40k contacts spiked unsubscribes right away.',
      },
      {
        id: 'c02-b',
        text: 'Fix the redirect server-side and send the corrected link only to the small batch that already received it.',
        quality: 'optimal',
        responseText: 'Clean fix. Redirect is live and only 180 contacts needed the update.',
      },
      {
        id: 'c02-c',
        text: 'Leave it paused until tomorrow and see if anyone writes in.',
        quality: 'neutral',
        responseText: 'Alright, holding the rest of the send for now.',
      },
    ],
    slaMinutes: 45,
  },
  {
    templateId: 'chat-03',
    sender: 'Jordan Vance',
    senderRole: 'Support Escalation Mgr',
    message:
      'An enterprise customer is angry about a 12-minute export timeout and wants an immediate status note. Tone check?',
    replies: [
      {
        id: 'c03-a',
        text: 'Tell them our uptime SLA is still 99.9% so this does not count as an incident.',
        quality: 'blunder',
        responseText: 'They escalated straight to their VP after seeing that reply.',
      },
      {
        id: 'c03-b',
        text: 'Send a brief note saying engineering is looking into it with no timeframe.',
        quality: 'neutral',
        responseText: 'Sent, though they already replied asking for an ETA.',
      },
      {
        id: 'c03-c',
        text: 'Acknowledge the impact, confirm engineering isolated the job queue, and commit to an update in 30 minutes.',
        quality: 'optimal',
        responseText: 'Customer appreciated the clarity and stood down the escalation.',
      },
    ],
    slaMinutes: 40,
  },
  {
    templateId: 'chat-04',
    sender: 'Kevin Okafor',
    senderRole: 'Procurement Lead',
    message:
      'A new analytics vendor wants us to sign their 1-page clickwrap before running a free trial with real customer data.',
    replies: [
      {
        id: 'c04-a',
        text: 'Hold off—no live customer data leaves our environment without legal DPA sign-off. Test with synthetic data only.',
        quality: 'optimal',
        responseText: 'Got it, I will tell the team to load sample fixtures only.',
      },
      {
        id: 'c04-b',
        text: 'Go ahead if it is under $5,000, nobody checks free trials.',
        quality: 'blunder',
        responseText: 'Compliance just froze the vendor onboarding and logged an exception.',
      },
      {
        id: 'c04-c',
        text: 'Forward the clickwrap to me and I will skim it after lunch.',
        quality: 'neutral',
        responseText: 'Sent over, keeping the vendor waiting until you review.',
      },
    ],
    slaMinutes: 45,
  },
  {
    templateId: 'chat-05',
    sender: 'Derek Huang',
    senderRole: 'Product Manager',
    message:
      'Sales wants us to demo an unannounced Q1 feature on a recorded webinar today. Green light?',
    replies: [
      {
        id: 'c05-a',
        text: 'Sure, just tell the host to speak quickly over the roadmap slide.',
        quality: 'blunder',
        responseText: 'A prospect clipped the recording and asked legal for delivery commitments.',
      },
      {
        id: 'c05-b',
        text: 'Only show generally available features on public recordings; keep Q1 previews in private NDA calls.',
        quality: 'optimal',
        responseText: 'Smart boundary. Updating the demo script now.',
      },
      {
        id: 'c05-c',
        text: 'Maybe show one static screenshot if sales insists.',
        quality: 'neutral',
        responseText: 'Okay, I will ask sales to trim it to a single mockup.',
      },
    ],
    slaMinutes: 50,
  },
  {
    templateId: 'chat-06',
    sender: 'Priya Nair',
    senderRole: 'People Operations',
    message:
      'Manager asked to move an employee’s performance check-in into a shared glass conference room during lunch hour.',
    replies: [
      {
        id: 'c06-a',
        text: 'Leave it where it is if no other rooms are free on the calendar.',
        quality: 'blunder',
        responseText: 'Half the floor walked past during a sensitive review. HR is unhappy.',
      },
      {
        id: 'c06-b',
        text: 'Suggest they reschedule to tomorrow instead.',
        quality: 'neutral',
        responseText: 'I will propose moving it to tomorrow morning.',
      },
      {
        id: 'c06-c',
        text: 'Rebook into a private enclosed room or switch to a confidential video room immediately.',
        quality: 'optimal',
        responseText: 'Moved to Room 4B with privacy blinds. Appreciate the catch.',
      },
    ],
    slaMinutes: 50,
  },
  {
    templateId: 'chat-07',
    sender: 'Samir Patel',
    senderRole: 'Data Engineering',
    message:
      'Nightly ETL failed on two billing rows due to null currency codes. Patch manually in prod or fix in pipeline?',
    replies: [
      {
        id: 'c07-a',
        text: 'Fix the schema fallback in the pipeline, backfill cleanly, and log the source ticket so it does not recur.',
        quality: 'optimal',
        responseText: 'Pipeline patch merged and backfill verified clean.',
      },
      {
        id: 'c07-b',
        text: 'Edit the two rows directly in production SQL and skip the ticket.',
        quality: 'blunder',
        responseText: 'Finance reconciliation now has an unaudited manual diff.',
      },
      {
        id: 'c07-c',
        text: 'Wait until tonight’s batch runs to see if it clears on its own.',
        quality: 'neutral',
        responseText: 'Leaving the rows stale until the next cycle.',
      },
    ],
    slaMinutes: 45,
  },
  {
    templateId: 'chat-08',
    sender: 'Rachel Cho',
    senderRole: 'Account Director',
    message:
      'Prospect asked for a 25% discount beyond my approval band if they sign before 5 PM. How should I respond?',
    replies: [
      {
        id: 'c08-a',
        text: 'Promise the 25% verbally now and ask finance for forgiveness tomorrow.',
        quality: 'blunder',
        responseText: 'Deal desk rejected the order form and now the client is furious.',
      },
      {
        id: 'c08-b',
        text: 'Tell them our pricing is non-negotiable and end the thread.',
        quality: 'neutral',
        responseText: 'They went quiet—might have been a bit abrupt.',
      },
      {
        id: 'c08-c',
        text: 'Hold your current band while submitting a fast-track deal desk request tied to a multi-year term.',
        quality: 'optimal',
        responseText: 'Deal desk approved 20% on a 2-year commit and the client agreed.',
      },
    ],
    slaMinutes: 45,
  },
  {
    templateId: 'chat-09',
    sender: 'Marcus Webb',
    senderRole: 'IT Security',
    message:
      'Someone in Sales forwarded a suspicious DocuSign invoice link asking if it is legit. What should they do?',
    replies: [
      {
        id: 'c09-a',
        text: 'Have them open it in an incognito tab just to check the sender logo.',
        quality: 'blunder',
        responseText: 'Clicking that link triggered a credential harvester alert.',
      },
      {
        id: 'c09-b',
        text: 'Tell them to delete it and ignore it.',
        quality: 'neutral',
        responseText: 'Deleted, though IT never got the headers to block the domain.',
      },
      {
        id: 'c09-c',
        text: 'Do not click—report it via the Phish Alert button and forward headers to security@workhub.',
        quality: 'optimal',
        responseText: 'Blocked the sender domain across the org in under two minutes.',
      },
    ],
    slaMinutes: 40,
  },
  {
    templateId: 'chat-10',
    sender: 'Owen Gallagher',
    senderRole: 'Customer Success',
    message:
      'Client champion left the company yesterday and their renewal is in 30 days. Next step?',
    replies: [
      {
        id: 'c10-a',
        text: 'Wait for them to email us once they hire a replacement.',
        quality: 'blunder',
        responseText: 'Competitor got in the door while we sat silent.',
      },
      {
        id: 'c10-b',
        text: 'Schedule an exec alignment intro with the remaining stakeholder and share a 1-page value recap.',
        quality: 'optimal',
        responseText: 'Executive sponsor booked for Thursday and loves the ROI summary.',
      },
      {
        id: 'c10-c',
        text: 'Send the automated renewal reminder email a week early.',
        quality: 'neutral',
        responseText: 'Sent the reminder, no reply yet.',
      },
    ],
    slaMinutes: 50,
  },
  {
    templateId: 'chat-11',
    sender: 'Lydia Chen',
    senderRole: 'FP&A Manager',
    message:
      'We spotted an unused $3,200/mo staging cluster still running from last quarter’s load test. Action?',
    replies: [
      {
        id: 'c11-a',
        text: 'Snapshot the config, confirm with infra owner in channel, and schedule teardown for 4 PM today.',
        quality: 'optimal',
        responseText: 'Infra confirmed unused—saved $38k annualized cleanly.',
      },
      {
        id: 'c11-b',
        text: 'Terminate it right now without pinging engineering.',
        quality: 'blunder',
        responseText: 'Turns out QA was running a final migration check on one node.',
      },
      {
        id: 'c11-c',
        text: 'Add it to next month’s cost review backlog.',
        quality: 'neutral',
        responseText: 'Logged for next month, burning another billing cycle.',
      },
    ],
    slaMinutes: 50,
  },
  {
    templateId: 'chat-12',
    sender: 'Grace Lindqvist',
    senderRole: 'Regional Ops Lead',
    message:
      'Two contractors submitted duplicate expense receipts for the same client dinner. How do we handle it?',
    replies: [
      {
        id: 'c12-a',
        text: 'Approve both so we do not slow down reimbursements.',
        quality: 'blunder',
        responseText: 'AP audit flagged duplicate payouts on the same receipt ID.',
      },
      {
        id: 'c12-b',
        text: 'Pause both claims, ask who paid the card charge, and approve only the verified cardholder receipt.',
        quality: 'optimal',
        responseText: 'Resolved in five minutes—honest mix-up and clean audit trail.',
      },
      {
        id: 'c12-c',
        text: 'Reject both without comment and let them resubmit.',
        quality: 'neutral',
        responseText: 'Both contractors pinged back confused about why it was denied.',
      },
    ],
    slaMinutes: 50,
  },
  {
    templateId: 'chat-13',
    sender: 'Trevor Knox',
    senderRole: 'Revenue Operations',
    message:
      'A sales rep accidentally imported 800 duplicate leads into CRM right before weekly reporting. Best move?',
    replies: [
      {
        id: 'c13-a',
        text: 'Roll back using the import batch ID before running the weekly snapshot and notify the rep.',
        quality: 'optimal',
        responseText: 'Batch rolled back cleanly and reporting stayed 100% accurate.',
      },
      {
        id: 'c13-b',
        text: 'Publish the inflated lead count now and add a footnote next week.',
        quality: 'blunder',
        responseText: 'Exec team noticed the bogus spike during the board prep call.',
      },
      {
        id: 'c13-c',
        text: 'Ask the rep to delete them one by one manually.',
        quality: 'neutral',
        responseText: 'That will take hours and delay the weekly report.',
      },
    ],
    slaMinutes: 45,
  },
  {
    templateId: 'chat-14',
    sender: 'Monica Reyes',
    senderRole: 'Partner Alliances',
    message:
      'Partner requested our customer logo deck to pitch their own prospects without naming which logos are approved.',
    replies: [
      {
        id: 'c14-a',
        text: 'Send the full internal customer roster so they can pick whichever looks biggest.',
        quality: 'blunder',
        responseText: 'Two NDA-restricted logos ended up in an external pitch deck.',
      },
      {
        id: 'c14-b',
        text: 'Share only the pre-cleared public reference slide deck approved by legal and marketing.',
        quality: 'optimal',
        responseText: 'Sent the approved public slide pack—zero NDA risk.',
      },
      {
        id: 'c14-c',
        text: 'Tell them we do not share logos with partners at all.',
        quality: 'neutral',
        responseText: 'They seemed disappointed, but at least nothing leaked.',
      },
    ],
    slaMinutes: 45,
  },
];

export const CROSS_APP_CHAT_TEMPLATES: readonly CrossAppPromptTemplate[] = [
  {
    templateId: 'xapp-01',
    sender: 'Elena Morales',
    senderRole: 'Finance Controller',
    buildMessage: (sheetFile, metricLabel) =>
      `Quick check before the steering deck locks — what is the exact figure for ${metricLabel} in ${sheetFile}?`,
    slaMinutes: 60,
  },
  {
    templateId: 'xapp-02',
    sender: 'Hannah Brooks',
    senderRole: 'VP Sales',
    buildMessage: (sheetFile, metricLabel) =>
      `Stepping into the leadership sync. Can you drop the ${metricLabel} number from ${sheetFile} here?`,
    slaMinutes: 55,
  },
  {
    templateId: 'xapp-03',
    sender: 'Lydia Chen',
    senderRole: 'FP&A Manager',
    buildMessage: (sheetFile, metricLabel) =>
      `Reconciling the executive summary slide — please confirm ${metricLabel} as listed in ${sheetFile}.`,
    slaMinutes: 60,
  },
  {
    templateId: 'xapp-04',
    sender: 'David Park',
    senderRole: 'Director of Ops',
    buildMessage: (sheetFile, metricLabel) =>
      `Need a fast verification for the board memo: what value do we have for ${metricLabel} in ${sheetFile}?`,
    slaMinutes: 55,
  },
];

export function createOnboardingMailTask(id: string, createdAtMin: number): MailTask {
  return {
    id,
    app: 'mail',
    from: 'Sarah Lin',
    fromRole: 'Operations Lead',
    subject: 'Welcome to Day 1 — Quick Inbox Check',
    incomingBody:
      'Welcome to the team! Let us make sure your Outlook Mail setup is working cleanly before standup wraps. Reply with the quick confirmation below.',
    replyTemplate:
      'Hi Sarah, excited to join the team! My WorkHub desktop is live and I am ready for my first shift.',
    importance: 'normal',
    createdAtMin,
    dueAtMin: createdAtMin + 95,
    status: 'pending',
  };
}

export function createOnboardingSheetTask(id: string, createdAtMin: number): SheetTask {
  return {
    id,
    app: 'sheets',
    fileName: 'Q3_APAC_Summary.xlsx',
    sheetTab: 'APAC_Q3',
    title: 'Q3 APAC Regional Summary (Day 1 Audit)',
    columns: [
      { key: 'hub', label: 'APAC Hub', align: 'left' },
      { key: 'revenue', label: 'Q3 Revenue', align: 'right' },
    ],
    rows: [
      { hub: 'Tokyo', revenue: '$185,000' },
      { hub: 'Singapore', revenue: '$162,500' },
      { hub: 'Sydney', revenue: '$135,000' },
      { hub: 'Q3 APAC Revenue Total', revenue: '$462,500' },
    ],
    defects: [
      {
        rowIndex: 3,
        colKey: 'revenue',
        currentValue: '$462,500',
        expectedValue: '$482,500',
        formulaHint: '=SUM(B1:B3) -> 185,000 + 162,500 + 135,000',
        issueLabel: 'Q3 APAC Revenue Total off by $20,000',
        fixed: false,
      },
    ],
    referenceKey: {
      label: 'Q3 APAC Revenue Total',
      cellRef: 'B4',
      value: '$482,500',
    },
    createdAtMin,
    dueAtMin: createdAtMin + 110,
    status: 'pending',
  };
}

export function createOnboardingCalendarTask(id: string, createdAtMin: number): CalendarTask {
  return {
    id,
    app: 'calendar',
    organizer: 'Sarah Lin',
    title: 'Day 1 Onboarding 1:1',
    durationSlots: 1,
    earliestSlot: 2,
    latestSlot: 5,
    constraintText: 'Morning window (10:00 AM - 11:30 AM), 30 min',
    attendeeBusySlots: [4],
    createdAtMin,
    dueAtMin: createdAtMin + 100,
    status: 'pending',
  };
}

export function createOnboardingChatTask(id: string, createdAtMin: number): ChatTask {
  return {
    id,
    app: 'chat',
    sender: 'Sarah Lin',
    senderRole: 'Operations Lead',
    kind: 'onboarding',
    message:
      'Nice work on the sheet audit and calendar! One last check: what is the verified Q3 APAC Revenue Total from Q3_APAC_Summary.xlsx?',
    expectedValue: '$482,500',
    sourceSheetName: 'Q3_APAC_Summary.xlsx',
    sourceMetricLabel: 'Q3 APAC Revenue Total',
    createdAtMin,
    dueAtMin: createdAtMin + 100,
    status: 'pending',
  };
}
