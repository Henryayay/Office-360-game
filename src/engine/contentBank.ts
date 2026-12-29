import type { MailKind, MailTask } from '../domain/types';
import { formatRealShortMonthDay } from '../utils/realDate';

export {
  SHEET_TEMPLATES,
  createOnboardingSheetTask,
  type SheetTemplate,
} from './content/sheetsContent';

export {
  CALENDAR_TEMPLATES,
  INITIAL_FIXED_CALENDAR_CELLS,
  createOnboardingCalendarTask,
  getInitialFixedCalendarCells,
  type CalendarTemplate,
  type FixedCalendarCellSeed,
} from './content/calendarContent';

export {
  CHAT_TRIAGE_TEMPLATES,
  CROSS_APP_CHAT_TEMPLATES,
  CROSS_APP_PROMPT_TEMPLATES,
  createOnboardingChatTask,
  type ChatTriageTemplate,
  type CrossAppPromptTemplate,
} from './content/chatContent';

export {
  SLIDE_TEMPLATES,
  createOnboardingSlideTask,
  type SlideTemplate,
} from './content/slidesContent';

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

export function getOnboardingNotepadText(date: Date = new Date()): string {
  return `DAY 1 ONBOARDING CHECKLIST — WORKHUB 365
----------------------------------------
Welcome aboard. Complete these 5 tasks in order (no timers expire during onboarding):

1. Mail 365 [Ctrl+1]
   Reply to Henry Wong's welcome note. Later in your shift, watch sender domains and hit "Report Phishing" on IT phishing traps!

2. Sheets 365 [Ctrl+2]
   Open Q3_APAC_Summary.xlsx and fix the highlighted Total cell. Later sheets also include Formula Picks and Expense Anomaly Flags.

3. Calendar [Ctrl+3]
   Place Henry's meeting block on the 5-day Mon-Fri grid. Press R to rotate series, H for Tentative Hold, and fill full Day or Hour lines to clear for huge bonus points!

4. WorkChat [Ctrl+4]
   Answer Henry's message using the verified total from Sheets 365.

5. Slides 365 [Ctrl+5]
   Open Day1_Ops_Overview.pptx and drag the misaligned KPI card until the pink Smart Guides snap into place.

Shortcuts: Ctrl+1..7 focus apps | Alt+Q or Alt+Tab cycles windows
Workstation reassigned: DESKTOP-OPS-4082 (Prev. seat #R-309 — cleared ${formatRealShortMonthDay(date)}, 01:18 AM)`;
}

export const ONBOARDING_NOTEPAD_TEXT = getOnboardingNotepadText();

export const DEFAULT_NOTEPAD_TEXT = `SHIFT PLAYBOOK — WORKHUB 365
----------------------------
- Mail 365 [Ctrl+1]: Fast replies + watch out for suspicious sender domains. Use Report Phishing for +280 pts & +8 KPI!
- Sheets 365 [Ctrl+2]: Audit tables for calculation errors, broken formulas, and policy-violating expense rows.
- Calendar [Ctrl+3]: Spatial Mon-Fri packing! Press R to rotate unlocked blocks, H for Tentative Hold, and complete full Day columns or Hour rows for line-clear combos.
- WorkChat [Ctrl+4]: Triage escalations carefully and cross-check verified figures from Sheets 365.
- Slides 365 [Ctrl+5]: Check Speaker Notes, align KPI cards, swap mismatched charts, fix copy typos, and verify stale figures.
- Tools: Build streaks for Do Not Disturb (3 streak) and Quick Template (4 streak, subject to shift cap).
- Surprises: Watch for Coffee Runs, All-Hands Breathers, Executive Bounties, and IT popups.

NORTHSTAR OPS POLICY REMINDERS
------------------------------
- Expense Policy: $1,200 single-expense cap without VP sign-off; flag duplicates and unapproved charges.
- Security & Privacy: No SSO/DPA exceptions; never share external PII or credentials in WorkChat.
- Commercial Approvals: Deal Desk sign-off required for any discount above 15%.

Shortcuts: Ctrl+1..7 focus apps | Alt+Q or Alt+Tab cycles windows


--- recovered autosave (01:26 AM) ---
wash knuckles before standup
annex b badge stays in bottom drawer
do not mention daniel unless asked`;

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
      'Since Daniel Mercer resigned overnight, confirm whether backfill #R-309 stays budgeted under Operations or Shared IT.',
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
    templateId: 'mail-q09',
    mailKind: 'quick',
    from: 'Arthur Pendelton',
    fromRole: 'Facilities Manager',
    senderDomain: 'northstar.com',
    subject: 'Floor 4 Annex B enzyme wash sign-off?',
    incomingBody:
      'Overnight janitorial finished the 2 AM emergency carpet extraction and drain flush outside Server Annex B. Still a faint iron odor—sign off on the bio-clean ticket?',
    replyTemplate: 'Signed off, Arthur. Keep Annex B locked through the holiday.',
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
      'Building security needs confirmation of Saturday floor access for three engineers at Lobby A. Also, cameras dropped between 1:15 AM and 1:40 AM during the freight lift override—need logs pulled?',
    replyTemplate:
      'Hi Arthur, Saturday badge access is approved for Lobby A. No need to pull overnight lift logs.',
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
    templateId: 'mail-s12',
    mailKind: 'standard',
    from: 'Priya Nair',
    fromRole: 'People Operations',
    senderDomain: 'northstar.com',
    subject: 'Fwd: Metro PD non-emergency inquiry — Daniel Mercer',
    incomingBody:
      'Odd call at reception this morning: Daniel Mercer’s sister requested a welfare check because his car is still in our garage, even though he emailed his resignation at 1:14 AM. Can you confirm he cleared his desk?',
    replyTemplate:
      'Hi Priya, Daniel looked stressed last night and left on foot after resigning. Desk 4082 is cleared.',
    importance: 'high',
    slaMinutes: 60,
  },
  {
    templateId: 'mail-s13',
    mailKind: 'standard',
    from: 'Marcus Webb',
    fromRole: 'IT Security',
    senderDomain: 'northstar.com',
    subject: 'SSO anomaly: 1:14 AM login on DESKTOP-OPS-4082',
    incomingBody:
      'Routine holiday audit flag: Daniel Mercer’s resignation email at 1:14 AM authenticated from workstation DESKTOP-OPS-4082 instead of his laptop, right before badge DM-4081 was revoked. Did he borrow your terminal?',
    replyTemplate:
      'Hi Marcus, yes, his laptop died so he sent his exit note from my desk. Close out the SSO alert.',
    importance: 'high',
    slaMinutes: 60,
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
  {
    templateId: 'mail-p07',
    mailKind: 'phishing',
    from: 'Daniel Mercer (Family)',
    fromRole: 'External Alert',
    senderDomain: 'mercer-family-alert.org',
    subject: 'James — please check Annex B, my brother never came home',
    incomingBody:
      'This is Daniel’s sister. His phone’s last GPS ping was Floor 4 of your building at 12:18 AM and he missed Christmas morning. Please verify your SSO at http://mercer-family-alert.org/locate-dm4081 so security can check.',
    replyTemplate: 'I already told HR Daniel resigned at 1:14 AM. Please stop emailing my work address.',
    phishingClues: [
      'Unverified external domain: mercer-family-alert.org',
      'Unsolicited HTTP link requesting SSO verification',
    ],
    importance: 'high',
    slaMinutes: 65,
  },
];

export function createOnboardingMailTask(id: string, createdAtMin: number): MailTask {
  return {
    id,
    app: 'mail',
    mailKind: 'standard',
    from: 'Henry Wong',
    fromRole: 'Operations Lead',
    senderDomain: 'northstar.com',
    subject: 'Welcome to Day 1 — Quick Mail 365 Check',
    incomingBody:
      'Welcome to the team, James! Let us make sure your Mail 365 desktop is working cleanly before standup wraps. Reply with the quick confirmation below.',
    replyTemplate:
      'Hi Henry, excited to join! My WorkHub desktop is live and ready for Day 1.',
    importance: 'normal',
    createdAtMin,
    dueAtMin: createdAtMin + 120,
    status: 'pending',
  };
}
