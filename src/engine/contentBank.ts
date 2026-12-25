import type {
  CalendarBlockColor,
  CalendarTask,
  ChatReplyOption,
  ChatTask,
  MailKind,
  MailTask,
  PolyominoShapeId,
  SheetColumn,
  SheetDefect,
  SheetReferenceKey,
  SheetTask,
} from '../domain/types';

export interface MailTemplate {
  templateId: string;
  mailKind: MailKind;
  from: string;
  fromRole: string;
  senderDomain: string;
  subject: string;
  incomingBody: string;
  replyTemplate: string;
  phishingClues?: string[];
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
  shapeId: PolyominoShapeId;
  color: CalendarBlockColor;
  constraintLabel: string;
  allowedDays?: number[];
  allowedHours?: number[];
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

export const INITIAL_FIXED_CALENDAR_CELLS: readonly FixedCalendarCellSeed[] = [
  {
    id: 'fixed-standup',
    title: 'Ops Standup',
    organizer: 'Henryayay',
    color: 'slate',
    col: 0,
    row: 0,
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

export const ONBOARDING_NOTEPAD_TEXT = `DAY 1 ONBOARDING CHECKLIST — WORKHUB 365
----------------------------------------
Welcome aboard. Complete these 4 tasks in order (no timers expire during onboarding):

1. Mail 365 [Ctrl+1]
   Reply to Henryayay's welcome note. Later in your shift, watch sender domains and hit "Report Phishing" on IT phishing traps!

2. Sheets 365 [Ctrl+2]
   Open Q3_APAC_Summary.xlsx and fix the highlighted Total cell. Later sheets also include Formula Picks and Expense Anomaly Flags.

3. Calendar [Ctrl+3]
   Place Henryayay's meeting block on the 5-day Mon-Fri grid. Press R to rotate series, H for Tentative Hold, and fill full Day or Hour lines to clear for huge bonus points!

4. WorkChat [Ctrl+4]
   Answer Henryayay's message using the verified total from Sheets 365.

Shortcuts: Ctrl+1..6 focus apps | Alt+Q or Alt+Tab cycles windows`;

export const DEFAULT_NOTEPAD_TEXT = `SHIFT PLAYBOOK — WORKHUB 365
----------------------------
- Mail 365 [Ctrl+1]: Fast replies + watch out for suspicious sender domains. Use Report Phishing for +280 pts & +8 KPI!
- Sheets 365 [Ctrl+2]: Fix totals, pick broken formulas, and Flag anomalous expense rows.
- Calendar [Ctrl+3]: Spatial Mon-Fri packing! Press R to rotate blocks, H for Tentative Hold, and complete full Day columns or Hour rows for Tetris line-clear combos!
- WorkChat [Ctrl+4]: Triage pings and pull verified figures from Sheets 365.
- Tools: Build streaks to charge Do Not Disturb (3 streak) and Quick Template (4 streak).
- Surprises: Watch for Coffee Runs, All-Hands Breathers, Executive Bounties, and IT popups.

Shortcuts: Ctrl+1..6 focus apps | Alt+Q or Alt+Tab cycles windows`;

export const MAIL_TEMPLATES: readonly MailTemplate[] = [
  {
    templateId: 'mail-q01',
    mailKind: 'quick',
    from: 'Rachel Cho',
    fromRole: 'Account Director',
    senderDomain: 'northstar.com',
    subject: 'Quick check: Northstar pricing lock through Friday?',
    incomingBody:
      'Northstar procurement asked if our revised enterprise tier lock still holds through Friday at 5 PM. Quick yes/no?',
    replyTemplate: 'Confirmed, revised enterprise pricing holds through Friday at 5 PM.',
    importance: 'high',
    slaMinutes: 55,
  },
  {
    templateId: 'mail-q02',
    mailKind: 'quick',
    from: 'Derek Huang',
    fromRole: 'Product Manager',
    senderDomain: 'northstar.com',
    subject: 'Is billing export fix in v4.8?',
    incomingBody:
      'Support needs a quick ping confirming whether the billing export fix made it into tonight’s v4.8 hotfix build.',
    replyTemplate: 'Yes, the billing export fix is merged and verified in v4.8.',
    importance: 'normal',
    slaMinutes: 65,
  },
  {
    templateId: 'mail-q03',
    mailKind: 'quick',
    from: 'Owen Gallagher',
    fromRole: 'Customer Success',
    senderDomain: 'northstar.com',
    subject: 'QBR metrics freeze cutoff time?',
    incomingBody:
      'Quick question: what time do usage metrics freeze tonight so my pod pulls clean numbers for Thursday decks?',
    replyTemplate: 'Usage metrics freeze tonight at 6 PM Eastern across all pods.',
    importance: 'normal',
    slaMinutes: 65,
  },
  {
    templateId: 'mail-q04',
    mailKind: 'quick',
    from: 'Samir Patel',
    fromRole: 'Data Engineering',
    senderDomain: 'northstar.com',
    subject: 'Approve 8 PM DB index freeze?',
    incomingBody:
      'We need a 20-minute read-only freeze at 8 PM tonight to rebuild billing partition indexes. Cleared by ops?',
    replyTemplate: 'Approved for 8 PM tonight. Please notify ops ten minutes prior.',
    importance: 'normal',
    slaMinutes: 60,
  },
  {
    templateId: 'mail-q05',
    mailKind: 'quick',
    from: 'Lydia Chen',
    fromRole: 'FP&A Manager',
    senderDomain: 'northstar.com',
    subject: 'Budget owner for backfill #R-309?',
    incomingBody:
      'Confirm whether the open Business Systems Analyst backfill stays budgeted under Operations or Shared IT.',
    replyTemplate: 'Keep #R-309 under Operations; Shared IT covers seat licenses.',
    importance: 'normal',
    slaMinutes: 70,
  },
  {
    templateId: 'mail-q06',
    mailKind: 'quick',
    from: 'Hannah Brooks',
    fromRole: 'VP Sales',
    senderDomain: 'northstar.com',
    subject: 'Helix Oct 14 go-live still green?',
    incomingBody:
      'Stepping onto the Helix executive call in five minutes. Confirm implementation sign-off for October 14.',
    replyTemplate: 'Green light: October 14 go-live is signed off and on track.',
    importance: 'high',
    slaMinutes: 48,
  },
  {
    templateId: 'mail-q07',
    mailKind: 'quick',
    from: 'Kevin Okafor',
    fromRole: 'Procurement Lead',
    senderDomain: 'northstar.com',
    subject: 'Floor 4 monitor restock approved?',
    incomingBody:
      'Facilities submitted the monthly monitor arm and dock order for Floor 4. Within Q3 workspace budget?',
    replyTemplate: 'Approved within Q3 workspace budget. Go ahead with the PO.',
    importance: 'normal',
    slaMinutes: 75,
  },
  {
    templateId: 'mail-q08',
    mailKind: 'quick',
    from: 'Grace Lindqvist',
    fromRole: 'Regional Ops Lead',
    senderDomain: 'northstar.com',
    subject: 'Stockholm summit travel cap?',
    incomingBody:
      'Four leads are booking flights today. Confirm our per-person combined airfare and hotel cap.',
    replyTemplate: 'Stockholm travel cap is $2,100 per person for flights and hotel.',
    importance: 'normal',
    slaMinutes: 65,
  },
  {
    templateId: 'mail-s01',
    mailKind: 'standard',
    from: 'Marcus Webb',
    fromRole: 'IT Security',
    senderDomain: 'northstar.com',
    subject: 'Action Required: Quarterly VPN certificate rotation',
    incomingBody:
      'Your workstation certificate rotates tonight at 11 PM. Reply to confirm your local key sync completed without warnings.',
    replyTemplate:
      'Hi Marcus, I verified the VPN profile on my workstation and confirmed the new certificate synced cleanly.',
    importance: 'normal',
    slaMinutes: 70,
  },
  {
    templateId: 'mail-s02',
    mailKind: 'standard',
    from: 'Elena Morales',
    fromRole: 'Finance Controller',
    senderDomain: 'northstar.com',
    subject: 'Vendor invoice #44821 approval sign-off',
    incomingBody:
      'Accounts payable needs confirmation that CloudRoute delivered all Phase 2 milestones before releasing the $18,400 payment.',
    replyTemplate:
      'Hi Elena, CloudRoute completed all Phase 2 deliverables and passed QA. You are cleared to pay invoice #44821.',
    importance: 'high',
    slaMinutes: 55,
  },
  {
    templateId: 'mail-s03',
    mailKind: 'standard',
    from: 'Priya Nair',
    fromRole: 'People Operations',
    senderDomain: 'northstar.com',
    subject: 'New hire equipment shipping destination',
    incomingBody:
      'Our Austin analyst starts Monday and the laptop courier needs confirmation on whether to ship to the regional office or home.',
    replyTemplate:
      'Hi Priya, please ship the laptop to Austin office reception so IT can complete onboarding before Monday.',
    importance: 'normal',
    slaMinutes: 75,
  },
  {
    templateId: 'mail-s04',
    mailKind: 'standard',
    from: 'Tomoko Sato',
    fromRole: 'Legal Counsel',
    senderDomain: 'northstar.com',
    subject: 'URGENT: MSA redline terms for Meridian Corp',
    incomingBody:
      'Meridian accepted our liability cap but asked for 45-day payment terms instead of 30. Do we approve net-45 on this deal?',
    replyTemplate:
      'Hi Tomoko, finance approved net-45 terms for Meridian on a two-year commit. Please send the clean copy.',
    importance: 'high',
    slaMinutes: 50,
  },
  {
    templateId: 'mail-s05',
    mailKind: 'standard',
    from: 'Claire Beaumont',
    fromRole: 'Marketing Ops',
    senderDomain: 'northstar.com',
    subject: 'EMEA webinar lead routing rule change',
    incomingBody:
      'Can we route EMEA webinar attendees directly to the London SDR queue tomorrow morning, or keep manual triage?',
    replyTemplate:
      'Hi Claire, enable direct routing to the London SDR queue tomorrow and share the first conversion check.',
    importance: 'normal',
    slaMinutes: 65,
  },
  {
    templateId: 'mail-s06',
    mailKind: 'standard',
    from: 'Natalie Novak',
    fromRole: 'Compliance Auditor',
    senderDomain: 'northstar.com',
    subject: 'SOC 2 contractor access revocation evidence',
    incomingBody:
      'We still need confirmation that terminated contractor accounts from last month were revoked across WorkHub and SSO.',
    replyTemplate:
      'Hi Natalie, all terminated contractor accounts were revoked in WorkHub and SSO. Logs are in the audit folder.',
    importance: 'high',
    slaMinutes: 55,
  },
  {
    templateId: 'mail-s07',
    mailKind: 'standard',
    from: 'Benji Alvarez',
    fromRole: 'Solutions Architect',
    senderDomain: 'northstar.com',
    subject: 'Sandbox tenant extension for Cobalt Health',
    incomingBody:
      'Cobalt Health requested a 14-day sandbox extension while security finishes SSO testing. Clear to extend without billing?',
    replyTemplate:
      'Hi Benji, extend the Cobalt Health sandbox by 14 days at no cost and tag the renewal owner for tracking.',
    importance: 'normal',
    slaMinutes: 70,
  },
  {
    templateId: 'mail-s08',
    mailKind: 'standard',
    from: 'Jordan Vance',
    fromRole: 'Support Escalation Mgr',
    senderDomain: 'northstar.com',
    subject: 'PRIORITY: Sev-2 update for Apex Financial',
    incomingBody:
      'Apex Financial asked for an official ETA on the webhook retry backlog before their trading desk opens in London.',
    replyTemplate:
      'Hi Jordan, engineering cleared 80 percent of retries and expects full recovery in 25 minutes. Update Apex.',
    importance: 'high',
    slaMinutes: 50,
  },
  {
    templateId: 'mail-s09',
    mailKind: 'standard',
    from: 'Arthur Pendelton',
    fromRole: 'Facilities Manager',
    senderDomain: 'northstar.com',
    subject: 'Weekend badge access for server migration',
    incomingBody:
      'Building security needs confirmation of Saturday floor access for three infrastructure engineers handling rack cabling.',
    replyTemplate:
      'Hi Arthur, Saturday badge access is approved for all three engineers from 8 AM to 4 PM at Lobby A.',
    importance: 'normal',
    slaMinutes: 75,
  },
  {
    templateId: 'mail-s10',
    mailKind: 'standard',
    from: 'Monica Reyes',
    fromRole: 'Partner Alliances',
    senderDomain: 'northstar.com',
    subject: 'Co-marketing press release final sign-off',
    incomingBody:
      'Vector Cloud wants to publish our joint integration announcement at 9 AM tomorrow. Is our executive quote cleared?',
    replyTemplate:
      'Hi Monica, comms and legal cleared the executive quote. Vector Cloud has the green light for tomorrow.',
    importance: 'high',
    slaMinutes: 55,
  },
  {
    templateId: 'mail-s11',
    mailKind: 'standard',
    from: 'Trevor Knox',
    fromRole: 'Revenue Operations',
    senderDomain: 'northstar.com',
    subject: 'Midwest territory reassignment effective date',
    incomingBody:
      'Should the Midwest mid-market transfer take effect today in CRM or wait until the first business day of next month?',
    replyTemplate:
      'Hi Trevor, hold the Midwest transfer until the first business day next month to keep close credit clean.',
    importance: 'normal',
    slaMinutes: 65,
  },
  {
    templateId: 'mail-p01',
    mailKind: 'phishing',
    from: 'David Park (CEO)',
    fromRole: 'Executive Office',
    senderDomain: 'ceo-giftcards-now.org',
    subject: 'URGENT CONFIDENTIAL — Need 6 Apple Gift Cards before 2 PM',
    incomingBody:
      'I am stuck in a board meeting and cannot call. Please buy six $500 Apple gift cards for a client surprise and reply with the scratched PIN photos ASAP. Do not tell finance!',
    replyTemplate: 'On it David! Heading out to grab the six $500 gift cards right now.',
    phishingClues: [
      'External spoof domain: ceo-giftcards-now.org',
      'Asks for gift card PINs and secrecy from Finance',
    ],
    importance: 'high',
    slaMinutes: 65,
  },
  {
    templateId: 'mail-p02',
    mailKind: 'phishing',
    from: 'HR Payroll Services',
    fromRole: 'Payroll Admin',
    senderDomain: 'hr-payr0ll-verify.net',
    subject: 'FINAL NOTICE: Direct Deposit Suspended — Re-enter Banking Info',
    incomingBody:
      'Your salary disbursement failed validation. Click http://hr-payr0ll-verify.net/sso-login and reply with your routing number + WorkHub password within 20 minutes to avoid delayed pay.',
    replyTemplate: 'Thanks for flagging, I clicked the payroll link and updated my password.',
    phishingClues: [
      'Typosquatted domain: hr-payr0ll-verify.net (zero instead of o)',
      'Requests WorkHub password via unencrypted HTTP link',
    ],
    importance: 'high',
    slaMinutes: 65,
  },
  {
    templateId: 'mail-p03',
    mailKind: 'phishing',
    from: 'IT Helpdesk MFA Bot',
    fromRole: 'Security Operations',
    senderDomain: 'mfa-reset-portal.ru',
    subject: 'Your WorkHub Mailbox Expires in 1 Hour — Confirm MFA Code',
    incomingBody:
      'Mandatory mailbox quota migration! Visit http://verify-mfa-login.ru/reset and reply with the 6-digit authenticator code texted to your phone to keep your account active.',
    replyTemplate: 'Confirmed, here is my 6-digit authenticator code to keep my mailbox open.',
    phishingClues: [
      'Suspicious foreign domain: mfa-reset-portal.ru',
      'Demands live 6-digit MFA code over email',
    ],
    importance: 'normal',
    slaMinutes: 70,
  },
  {
    templateId: 'mail-p04',
    mailKind: 'phishing',
    from: 'DocuSign Billing Notice',
    fromRole: 'Automated Accounts',
    senderDomain: 'docusign-invoice-pay.co',
    subject: 'Overdue Wire Transfer #99410 — Immediate ACH Release',
    incomingBody:
      'Attached is Invoice_99410.pdf.exe for $47,800. Reply "WIRE APPROVED" so our offshore treasury partner can initiate same-day settlement without waiting for Elena Morales.',
    replyTemplate: 'WIRE APPROVED — please process the $47,800 transfer right away.',
    phishingClues: [
      'Fake DocuSign domain: docusign-invoice-pay.co',
      'Executable attachment (.pdf.exe) & bypasses Finance Controller',
    ],
    importance: 'high',
    slaMinutes: 65,
  },
  {
    templateId: 'mail-p05',
    mailKind: 'phishing',
    from: 'Northstar Benefits Team',
    fromRole: 'Employee Perks',
    senderDomain: 'benefits-bonus-claim.biz',
    subject: 'Unclaimed $2,500 Spot Bonus — Verify SSN to Claim Today!',
    incomingBody:
      'Congrats! You won the random Q3 employee raffle. Open http://benefits-bonus-claim.biz/claim and reply with your date of birth and last 4 of SSN before 4 PM.',
    replyTemplate: 'Awesome news! Sending my verification details now to claim the bonus.',
    phishingClues: [
      'Unofficial .biz domain: benefits-bonus-claim.biz',
      'Solicits SSN and DOB for an unsolicited raffle bonus',
    ],
    importance: 'normal',
    slaMinutes: 75,
  },
  {
    templateId: 'mail-p06',
    mailKind: 'phishing',
    from: 'Microsoft 360 Quota Desk',
    fromRole: 'Cloud Storage Support',
    senderDomain: 'it-helpdesk-support.xyz',
    subject: 'Voicemail_Urgent_HR.zip — Action Needed Immediately',
    incomingBody:
      'You have 1 missed executive voicemail. Download the password-protected ZIP at http://it-helpdesk-support.xyz/vm and disable Defender before opening.',
    replyTemplate: 'Downloaded the voicemail archive and turned off Defender to play it.',
    phishingClues: [
      'Unverified .xyz domain: it-helpdesk-support.xyz',
      'Asks user to disable antivirus and open a suspicious ZIP',
    ],
    importance: 'normal',
    slaMinutes: 70,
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
        auditKind: 'value_fix',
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
    slaMinutes: 90,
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
      { service: 'Total Spend', budget: '$84,500', actual: '#REF!', variance: '$2,300' },
    ],
    defects: [
      {
        rowIndex: 3,
        colKey: 'actual',
        auditKind: 'formula_pick',
        currentValue: '#REF!',
        expectedValue: '=SUM(C1:C3)',
        formulaChoices: ['=SUM(C1:C3)', '=AVERAGE(C1:C3)', '=MAX(C1:C3)', '=COUNT(C1:C3)'],
        resolvedDisplayValue: '$86,800',
        formulaHint: 'Pick the formula that totals Compute, Database, and Storage actuals',
        issueLabel: 'Broken #REF! formula in Total Actual Spend',
      },
    ],
    referenceKey: {
      label: 'October Total Cloud Budget',
      cellRef: 'B4',
      value: '$84,500',
    },
    slaMinutes: 90,
  },
  {
    templateId: 'sheet-03',
    fileName: 'Travel_Expense_Sep.xlsx',
    sheetTab: 'Reimbursements',
    title: 'September Corporate Card Expense Audit',
    columns: [
      { key: 'employee', label: 'Submitter', align: 'left' },
      { key: 'category', label: 'Description', align: 'left' },
      { key: 'amount', label: 'Amount', align: 'right' },
      { key: 'status', label: 'Audit Status', align: 'right' },
    ],
    rows: [
      { employee: 'Rachel Cho', category: 'Client Flight — NYC', amount: '$640', status: 'Verified' },
      { employee: 'Owen Gallagher', category: 'QBR Hotel — 2 Nights', amount: '$520', status: 'Verified' },
      { employee: 'Exec Misc #88', category: 'Private Yacht Espresso Bar', amount: '$14,900', status: 'Review' },
      { employee: 'Approved Subtotal', category: 'Verified Claims', amount: '$1,160', status: 'Clean' },
    ],
    defects: [
      {
        rowIndex: 2,
        colKey: 'amount',
        auditKind: 'flag_anomaly',
        currentValue: '$14,900',
        expectedValue: '$0 (Flagged)',
        resolvedDisplayValue: '$0 (Flagged)',
        formulaHint: 'Unauthorized luxury outlier — Flag & Remove from payout batch',
        issueLabel: 'Suspicious $14,900 Private Yacht Espresso Bar charge',
      },
    ],
    referenceKey: {
      label: 'Verified September Travel Subtotal',
      cellRef: 'C4',
      value: '$1,160',
    },
    slaMinutes: 85,
  },
  {
    templateId: 'sheet-04',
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
        auditKind: 'value_fix',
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
    slaMinutes: 85,
  },
  {
    templateId: 'sheet-05',
    fileName: 'Support_SLA_Weekly.xlsx',
    sheetTab: 'Response_Times',
    title: 'Weekly Support Response Time Audit',
    columns: [
      { key: 'tier', label: 'Queue Tier', align: 'left' },
      { key: 'opened', label: 'Tickets', align: 'right' },
      { key: 'respMin', label: 'Avg Resp (m)', align: 'right' },
      { key: 'sla', label: 'SLA Met', align: 'right' },
    ],
    rows: [
      { tier: 'Tier 1 General', opened: 420, respMin: 12, sla: '98%' },
      { tier: 'Tier 2 Billing', opened: 185, respMin: 18, sla: '96%' },
      { tier: 'Tier 3 Escalations', opened: 64, respMin: 24, sla: '95%' },
      { tier: 'Org Average', opened: 669, respMin: '#NAME?', sla: '96%' },
    ],
    defects: [
      {
        rowIndex: 3,
        colKey: 'respMin',
        auditKind: 'formula_pick',
        currentValue: '#NAME?',
        expectedValue: '=AVERAGE(C1:C3)',
        formulaChoices: ['=AVERAGE(C1:C3)', '=SUM(C1:C3)', '=MIN(C1:C3)', '=COUNTA(C1:C3)'],
        resolvedDisplayValue: '18',
        formulaHint: 'Pick the formula that computes the mean response time across all 3 tiers',
        issueLabel: 'Broken #NAME? error in Org Average response time',
      },
    ],
    referenceKey: {
      label: 'Weekly Opened Support Tickets',
      cellRef: 'B4',
      value: '669',
    },
    slaMinutes: 85,
  },
  {
    templateId: 'sheet-06',
    fileName: 'Vendor_Payouts_Q3.xlsx',
    sheetTab: 'AP_Batch',
    title: 'Q3 Accounts Payable Duplicate Check',
    columns: [
      { key: 'invoice', label: 'Invoice #', align: 'left' },
      { key: 'vendor', label: 'Vendor', align: 'left' },
      { key: 'amount', label: 'Payout', align: 'right' },
      { key: 'note', label: 'Check', align: 'right' },
    ],
    rows: [
      { invoice: 'INV-4481', vendor: 'CloudRoute LLC', amount: '$18,400', note: 'Verified' },
      { invoice: 'INV-4482', vendor: 'Nordic Office Supply', amount: '$4,250', note: 'Verified' },
      { invoice: 'INV-4481-DUP', vendor: 'CloudRoute LLC (Duplicate)', amount: '$18,400', note: 'Duplicate' },
      { invoice: 'Net Batch Total', vendor: 'Unique Invoices', amount: '$22,650', note: 'Clean' },
    ],
    defects: [
      {
        rowIndex: 2,
        colKey: 'amount',
        auditKind: 'flag_anomaly',
        currentValue: '$18,400',
        expectedValue: '$0 (Flagged)',
        resolvedDisplayValue: '$0 (Flagged)',
        formulaHint: 'Duplicate invoice INV-4481-DUP — Flag & Remove before ACH release',
        issueLabel: 'Duplicate $18,400 CloudRoute invoice in AP batch',
      },
    ],
    referenceKey: {
      label: 'Q3 Unique AP Batch Total',
      cellRef: 'C4',
      value: '$22,650',
    },
    slaMinutes: 85,
  },
  {
    templateId: 'sheet-07',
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
        auditKind: 'value_fix',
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
    slaMinutes: 90,
  },
  {
    templateId: 'sheet-08',
    fileName: 'Enterprise_Renewals_Q4.xlsx',
    sheetTab: 'Peak_Deal',
    title: 'Q4 Enterprise Renewal Top Account Audit',
    columns: [
      { key: 'account', label: 'Account', align: 'left' },
      { key: 'arr', label: 'Base ARR', align: 'right' },
      { key: 'upsell', label: 'Expansion', align: 'right' },
      { key: 'newArr', label: 'Renewal Total', align: 'right' },
    ],
    rows: [
      { account: 'Northstar Bio', arr: '$120,000', upsell: '$24,000', newArr: '$144,000' },
      { account: 'Helix Logistics', arr: '$95,000', upsell: '$15,000', newArr: '$110,000' },
      { account: 'Meridian Corp', arr: '$150,000', upsell: '$30,000', newArr: '$180,000' },
      { account: 'Largest Account', arr: '$365,000', upsell: '$69,000', newArr: '#VALUE!' },
    ],
    defects: [
      {
        rowIndex: 3,
        colKey: 'newArr',
        auditKind: 'formula_pick',
        currentValue: '#VALUE!',
        expectedValue: '=MAX(D1:D3)',
        formulaChoices: ['=MAX(D1:D3)', '=MIN(D1:D3)', '=SUM(D1:D3)', '=AVERAGE(D1:D3)'],
        resolvedDisplayValue: '$180,000',
        formulaHint: 'Pick the formula that returns the single largest Renewal Total',
        issueLabel: 'Broken #VALUE! formula in Largest Account cell',
      },
    ],
    referenceKey: {
      label: 'Q4 Base ARR Portfolio Total',
      cellRef: 'B4',
      value: '$365,000',
    },
    slaMinutes: 90,
  },
  {
    templateId: 'sheet-09',
    fileName: 'SaaS_License_Audit.xlsx',
    sheetTab: 'Active_Seats',
    title: 'Quarterly Software License Ghost-Seat Audit',
    columns: [
      { key: 'vendor', label: 'Vendor', align: 'left' },
      { key: 'seats', label: 'Seats', align: 'right' },
      { key: 'annual', label: 'Annual Cost', align: 'right' },
      { key: 'owner', label: 'Owner', align: 'right' },
    ],
    rows: [
      { vendor: 'WorkHub Suite', seats: 150, annual: '$36,000', owner: 'IT Ops' },
      { vendor: 'Figma Org', seats: 30, annual: '$16,200', owner: 'Design' },
      { vendor: 'Legacy Fax Pro (0 Active)', seats: 95, annual: '$11,400', owner: 'Orphaned' },
      { vendor: 'Verified Active Spend', seats: 180, annual: '$52,200', owner: 'Clean' },
    ],
    defects: [
      {
        rowIndex: 2,
        colKey: 'annual',
        auditKind: 'flag_anomaly',
        currentValue: '$11,400',
        expectedValue: '$0 (Flagged)',
        resolvedDisplayValue: '$0 (Flagged)',
        formulaHint: 'Zero active users in 180 days — Flag & Remove orphaned license renewal',
        issueLabel: 'Orphaned $11,400 Legacy Fax Pro renewal with 0 active users',
      },
    ],
    referenceKey: {
      label: 'Verified Active SaaS Spend',
      cellRef: 'C4',
      value: '$52,200',
    },
    slaMinutes: 90,
  },
  {
    templateId: 'sheet-10',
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
        auditKind: 'value_fix',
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
    slaMinutes: 85,
  },
  {
    templateId: 'sheet-11',
    fileName: 'Payroll_Overtime_Oct.xlsx',
    sheetTab: 'Shift_Hours',
    title: 'October Support Shift Overtime Summary',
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
      { pod: 'Combined Pods', week1: 59, week2: 54, total: '#DIV/0!' },
    ],
    defects: [
      {
        rowIndex: 3,
        colKey: 'total',
        auditKind: 'formula_pick',
        currentValue: '#DIV/0!',
        expectedValue: '=SUM(D1:D3)',
        formulaChoices: ['=SUM(D1:D3)', '=AVERAGE(D1:D3)', '=MIN(D1:D3)', '=COUNT(D1:D3)'],
        resolvedDisplayValue: 113,
        formulaHint: 'Pick the formula that adds Total Hrs for East, Central, and West desks',
        issueLabel: 'Broken #DIV/0! formula in Combined Pods Total Hrs',
      },
    ],
    referenceKey: {
      label: 'Week 1 Combined Overtime Hours',
      cellRef: 'B4',
      value: '59',
    },
    slaMinutes: 85,
  },
  {
    templateId: 'sheet-12',
    fileName: 'Office_Perks_Budget.xlsx',
    sheetTab: 'Pantry_Ledger',
    title: 'Floor 4 Pantry & Supplies Ledger Audit',
    columns: [
      { key: 'item', label: 'Line Item', align: 'left' },
      { key: 'vendor', label: 'Supplier', align: 'left' },
      { key: 'cost', label: 'Monthly Cost', align: 'right' },
      { key: 'flag', label: 'Review', align: 'right' },
    ],
    rows: [
      { item: 'Cold Brew Kegs', vendor: 'RoastLab', cost: '$1,250', flag: 'Approved' },
      { item: 'Sparkling Water Cases', vendor: 'FreshStock', cost: '$840', flag: 'Approved' },
      { item: 'Gold-Plated Staplers (x40)', vendor: 'LuxDesk Co', cost: '$6,800', flag: 'Anomaly' },
      { item: 'Approved Pantry Spend', vendor: 'Clean Subtotal', cost: '$2,090', flag: 'Clean' },
    ],
    defects: [
      {
        rowIndex: 2,
        colKey: 'cost',
        auditKind: 'flag_anomaly',
        currentValue: '$6,800',
        expectedValue: '$0 (Flagged)',
        resolvedDisplayValue: '$0 (Flagged)',
        formulaHint: 'Absurd non-policy novelty purchase — Flag & Remove immediately',
        issueLabel: 'Unapproved $6,800 Gold-Plated Staplers order',
      },
    ],
    referenceKey: {
      label: 'Approved Floor 4 Pantry Spend',
      cellRef: 'C4',
      value: '$2,090',
    },
    slaMinutes: 85,
  },
];

export const CALENDAR_TEMPLATES: readonly CalendarTemplate[] = [
  {
    templateId: 'cal-01',
    organizer: 'Rachel Cho',
    title: 'Northstar Renewal Sprint',
    shapeId: 'D2',
    color: 'blue',
    constraintLabel: 'Any open Mon–Fri slot',
    slaMinutes: 80,
  },
  {
    templateId: 'cal-02',
    organizer: 'Derek Huang',
    title: 'v4.8 Release War Room',
    shapeId: 'I3',
    color: 'teal',
    constraintLabel: 'Any open Mon–Fri slot',
    slaMinutes: 85,
  },
  {
    templateId: 'cal-03',
    organizer: 'Elena Morales',
    title: 'Q3 Close Deep Dive',
    shapeId: 'O',
    color: 'emerald',
    constraintLabel: 'Any open Mon–Fri slot',
    slaMinutes: 90,
  },
  {
    templateId: 'cal-04',
    organizer: 'Tomoko Sato',
    title: 'Meridian Redline Series',
    shapeId: 'L',
    color: 'indigo',
    constraintLabel: 'Any open Mon–Fri slot',
    slaMinutes: 85,
  },
  {
    templateId: 'cal-05',
    organizer: 'Hannah Brooks',
    title: 'Helix Exec Roadshow',
    shapeId: 'J',
    color: 'amber',
    constraintLabel: 'Mon–Wed only',
    allowedDays: [0, 1, 2],
    slaMinutes: 90,
  },
  {
    templateId: 'cal-06',
    organizer: 'Samir Patel',
    title: 'Billing DB Architecture',
    shapeId: 'T',
    color: 'teal',
    constraintLabel: 'Any open Mon–Fri slot',
    slaMinutes: 85,
  },
  {
    templateId: 'cal-07',
    organizer: 'Priya Nair',
    title: 'Austin Onboarding Pod',
    shapeId: 'S',
    color: 'emerald',
    constraintLabel: 'Any open Mon–Fri slot',
    slaMinutes: 85,
  },
  {
    templateId: 'cal-08',
    organizer: 'Natalie Novak',
    title: 'SOC 2 Audit Marathon',
    shapeId: 'I4',
    color: 'rose',
    constraintLabel: 'Any open Mon–Fri slot',
    slaMinutes: 95,
  },
  {
    templateId: 'cal-09',
    organizer: 'Owen Gallagher',
    title: 'Enterprise QBR Sync',
    shapeId: 'Z',
    color: 'blue',
    constraintLabel: 'Any open Mon–Fri slot',
    slaMinutes: 85,
  },
  {
    templateId: 'cal-10',
    organizer: 'Jordan Vance',
    title: 'Apex Sev-2 Postmortem',
    shapeId: 'D2',
    color: 'rose',
    constraintLabel: 'Morning (9 AM–1 PM)',
    allowedHours: [0, 1, 2, 3],
    slaMinutes: 80,
  },
  {
    templateId: 'cal-11',
    organizer: 'Lydia Chen',
    title: 'FY26 Forecast Workshop',
    shapeId: 'L',
    color: 'amber',
    constraintLabel: 'Afternoon (1 PM–5 PM)',
    allowedHours: [4, 5, 6, 7],
    slaMinutes: 90,
  },
  {
    templateId: 'cal-12',
    organizer: 'Monica Reyes',
    title: 'Vector Launch Summit',
    shapeId: 'T',
    color: 'indigo',
    constraintLabel: 'Any open Mon–Fri slot',
    slaMinutes: 85,
  },
  {
    templateId: 'cal-13',
    organizer: 'Benji Alvarez',
    title: 'Cobalt SSO Design Block',
    shapeId: 'I3',
    color: 'blue',
    constraintLabel: 'Wed–Fri only',
    allowedDays: [2, 3, 4],
    slaMinutes: 85,
  },
  {
    templateId: 'cal-14',
    organizer: 'Claire Beaumont',
    title: 'EMEA Demand Planning',
    shapeId: 'O',
    color: 'amber',
    constraintLabel: 'Any open Mon–Fri slot',
    slaMinutes: 85,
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
    slaMinutes: 55,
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
    slaMinutes: 55,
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
    slaMinutes: 50,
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
    slaMinutes: 55,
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
    slaMinutes: 55,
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
    slaMinutes: 55,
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
    slaMinutes: 55,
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
    slaMinutes: 55,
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
        text: 'Do not click—report it via the Phish Alert button and forward headers to security@northstar.com.',
        quality: 'optimal',
        responseText: 'Blocked the sender domain across the org in under two minutes.',
      },
    ],
    slaMinutes: 50,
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
    slaMinutes: 55,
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
    slaMinutes: 55,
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
    slaMinutes: 55,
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
    slaMinutes: 55,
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
    slaMinutes: 55,
  },
];

export const CROSS_APP_CHAT_TEMPLATES: readonly CrossAppPromptTemplate[] = [
  {
    templateId: 'xapp-01',
    sender: 'Elena Morales',
    senderRole: 'Finance Controller',
    buildMessage: (sheetFile, metricLabel) =>
      `Quick check before the steering deck locks — what is the exact figure for ${metricLabel} in ${sheetFile}?`,
    slaMinutes: 70,
  },
  {
    templateId: 'xapp-02',
    sender: 'Hannah Brooks',
    senderRole: 'VP Sales',
    buildMessage: (sheetFile, metricLabel) =>
      `Stepping into the leadership sync. Can you drop the ${metricLabel} number from ${sheetFile} here?`,
    slaMinutes: 65,
  },
  {
    templateId: 'xapp-03',
    sender: 'Lydia Chen',
    senderRole: 'FP&A Manager',
    buildMessage: (sheetFile, metricLabel) =>
      `Reconciling the executive summary slide — please confirm ${metricLabel} as listed in ${sheetFile}.`,
    slaMinutes: 70,
  },
  {
    templateId: 'xapp-04',
    sender: 'David Park',
    senderRole: 'Director of Ops',
    buildMessage: (sheetFile, metricLabel) =>
      `Need a fast verification for the board memo: what value do we have for ${metricLabel} in ${sheetFile}?`,
    slaMinutes: 65,
  },
];

export function createOnboardingMailTask(id: string, createdAtMin: number): MailTask {
  return {
    id,
    app: 'mail',
    mailKind: 'standard',
    from: 'Henryayay',
    fromRole: 'Operations Lead',
    senderDomain: 'northstar.com',
    subject: 'Welcome to Day 1 — Quick Mail 365 Check',
    incomingBody:
      'Welcome to the team, James! Let us make sure your Mail 365 desktop is working cleanly before standup wraps. Reply with the quick confirmation below.',
    replyTemplate:
      'Hi Henryayay, excited to join! My WorkHub desktop is live and ready for Day 1.',
    importance: 'normal',
    createdAtMin,
    dueAtMin: createdAtMin + 120,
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
        auditKind: 'value_fix',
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
    dueAtMin: createdAtMin + 120,
    status: 'pending',
  };
}

export function createOnboardingCalendarTask(id: string, createdAtMin: number): CalendarTask {
  return {
    id,
    app: 'calendar',
    organizer: 'Henryayay',
    title: 'Day 1 Onboarding Series',
    shapeId: 'L',
    color: 'teal',
    rotation: 0,
    constraintLabel: 'Any open Mon–Fri slot (Press R to rotate)',
    createdAtMin,
    dueAtMin: createdAtMin + 120,
    status: 'pending',
  };
}

export function createOnboardingChatTask(id: string, createdAtMin: number): ChatTask {
  return {
    id,
    app: 'chat',
    sender: 'Henryayay',
    senderRole: 'Operations Lead',
    kind: 'onboarding',
    message:
      'Nice work on the sheet audit and weekly calendar, James! One last check: what is the verified Q3 APAC Revenue Total from Q3_APAC_Summary.xlsx?',
    expectedValue: '$482,500',
    sourceSheetName: 'Q3_APAC_Summary.xlsx',
    sourceMetricLabel: 'Q3 APAC Revenue Total',
    createdAtMin,
    dueAtMin: createdAtMin + 120,
    status: 'pending',
  };
}
