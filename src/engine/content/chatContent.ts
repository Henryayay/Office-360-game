import type { ChatFollowUp, ChatReplyOption, ChatTask } from '../../domain/types';

export interface ChatTriageTemplate {
  templateId: string;
  sender: string;
  senderRole: string;
  channelLabel: string;
  message: string;
  replies: ChatReplyOption[];
  followUp?: ChatFollowUp;
  slaMinutes: number;
}

export interface CrossAppPromptTemplate {
  templateId: string;
  sender: string;
  senderRole: string;
  buildMessage: (sheetFile: string, metricLabel: string) => string;
  slaMinutes: number;
}

export const CHAT_TRIAGE_TEMPLATES: readonly ChatTriageTemplate[] = [
  {
    templateId: 'chat-01',
    sender: 'Benji Alvarez',
    senderRole: 'Solutions Architect',
    channelLabel: '#client-pilot · Internal',
    message:
      'Prospect CFO says their Okta admin is OOO and wants a temporary SSO bypass for 48 hours so they can kick off the pilot today. Call?',
    replies: [
      {
        id: 'c01-a',
        text: 'Keep SSO enforced per policy, offer a 10-minute SAML setup call with their backup IT lead, and stage a sandbox demo.',
        quality: 'optimal',
        responseText: 'Clear boundary—their backup IT admin jumped on and SAML is already configured.',
      },
      {
        id: 'c01-b',
        text: 'Hold off on answering for now; let me loop in InfoSec later today and confirm whether exceptions are still frozen.',
        quality: 'neutral',
        responseText: 'Got it, I will tell them we are still reviewing internally while they wait.',
      },
      {
        id: 'c01-c',
        text: 'Happy to unblock the pilot—grant a 48-hour SSO exception for the CFO account and log a retroactive ticket with InfoSec.',
        quality: 'blunder',
        responseText: 'InfoSec auto-flagged the SSO bypass in audit logs and suspended the pilot tenant.',
      },
      {
        id: 'c01-d',
        text: 'Create a shared pilot login under your own Northstar workspace so the CFO can preview dashboards until Monday.',
        quality: 'blunder',
        responseText: 'Sharing internal credentials with an external user triggered an immediate SecOps alert.',
      },
    ],
    followUp: {
      message:
        'Their VP of Finance just jumped on the call and says they will pause the $180k evaluation if the CFO cannot see live dashboards before 3 PM. Final guidance?',
      replies: [
        {
          id: 'c01-f1',
          text: 'Offer a live screen-share walkthrough with synthetic telemetry at 2:30 PM while keeping SSO mandatory for direct tenant logins.',
          quality: 'optimal',
          responseText: 'They loved the screen-share walkthrough and scheduled SSO handoff for tomorrow morning.',
        },
        {
          id: 'c01-f2',
          text: 'Ask their AE to handle the pushback and reschedule the entire kickoff call to next Tuesday.',
          quality: 'neutral',
          responseText: 'Pushed to Tuesday—lost a bit of momentum, though security stayed clean.',
        },
        {
          id: 'c01-f3',
          text: 'Given the $180k deal size, approve a one-day read-only password login and revoke it automatically at 5 PM.',
          quality: 'blunder',
          responseText: 'SOC 2 audit policy forbids zero-SSO exceptions regardless of deal size—Compliance escalated.',
        },
      ],
    },
    slaMinutes: 38,
  },
  {
    templateId: 'chat-02',
    sender: 'Claire Beaumont',
    senderRole: 'Marketing Ops',
    channelLabel: '#growth-ops · Internal',
    message:
      'Our 40k webinar blast went out with a broken UTM redirect for 3 minutes before we paused it—180 contacts got it. Next step?',
    replies: [
      {
        id: 'c02-a',
        text: 'Patch the redirect server-side immediately, send a concise corrected link only to the 180 recipients, then resume the remaining batch.',
        quality: 'optimal',
        responseText: 'Redirect is live, 180 contacts got the clean link, and the rest went out smoothly.',
      },
      {
        id: 'c02-b',
        text: 'Keep the entire campaign paused until tomorrow morning while we audit every campaign link across the marketing workspace.',
        quality: 'neutral',
        responseText: 'Holding the send until tomorrow—we will miss today’s registration window.',
      },
      {
        id: 'c02-c',
        text: 'Fix the template URL and relaunch the full 40k blast immediately with "Updated Link" in the subject so nobody misses out.',
        quality: 'blunder',
        responseText: 'Double-emailing the initial segment and blasting "Updated Link" to 40k spiked unsubscribes.',
      },
      {
        id: 'c02-d',
        text: 'Resume the rest of the send right away and skip fixing the 180 early sends since 0.4% bounce noise is within normal tolerance.',
        quality: 'blunder',
        responseText: 'Several enterprise VIPs were in that first 180 batch and flagged the dead registration link.',
      },
    ],
    slaMinutes: 40,
  },
  {
    templateId: 'chat-03',
    sender: 'Jordan Vance',
    senderRole: 'Support Escalation Mgr',
    channelLabel: '#incident-sev2 · Urgent',
    message:
      'Meridian Corp hit a 12-minute billing export timeout and their Director of IT is demanding an immediate root-cause note. Tone check?',
    replies: [
      {
        id: 'c03-a',
        text: 'Acknowledge the export delay, confirm engineering isolated the worker queue bottleneck, and commit to a concrete status update in 30 minutes.',
        quality: 'optimal',
        responseText: 'Meridian thanked us for the crisp ownership and stood down the executive escalation.',
      },
      {
        id: 'c03-b',
        text: 'Send a polite acknowledgement confirming support received the ticket and that we will follow up once engineering closes its review.',
        quality: 'neutral',
        responseText: 'Sent—they immediately replied asking for a firm ETA and severity owner.',
      },
      {
        id: 'c03-c',
        text: 'Reassure them our monthly uptime remains 99.94% within SLA terms, so the 12-minute queue delay does not constitute a service incident.',
        quality: 'blunder',
        responseText: 'Citing SLA math during an active export freeze made them escalate straight to our VP.',
      },
      {
        id: 'c03-d',
        text: 'Promise full root-cause resolution and a permanent database migration patch by 4 PM today so they know leadership is prioritizing them.',
        quality: 'blunder',
        responseText: 'Engineering never approved a 4 PM migration—overpromising an unverified fix backfired hard.',
      },
    ],
    followUp: {
      message:
        'Meridian’s IT Director just replied asking us to paste the raw production stack trace and affected tenant IDs into the support thread for their compliance binder.',
      replies: [
        {
          id: 'c03-f1',
          text: 'Share a sanitized incident summary limited to Meridian’s workspace and offer a formal post-mortem PDF after engineering sign-off.',
          quality: 'optimal',
          responseText: 'Perfect—sanitized summary accepted and zero multi-tenant data exposed.',
        },
        {
          id: 'c03-f2',
          text: 'Tell them we cannot share any technical details in chat and ask them to open a formal legal request.',
          quality: 'neutral',
          responseText: 'Safe on privacy, though the stiff tone kept the account mildly frustrated.',
        },
        {
          id: 'c03-f3',
          text: 'Paste the anonymized stack trace and job queue tenant IDs now to demonstrate full transparency during their audit.',
          quality: 'blunder',
          responseText: 'Other customers’ tenant IDs were in that queue dump—InfoSec just opened a P1 data leak review.',
        },
      ],
    },
    slaMinutes: 36,
  },
  {
    templateId: 'chat-04',
    sender: 'Kevin Okafor',
    senderRole: 'Procurement Lead',
    channelLabel: '#vendor-procurement',
    message:
      'A new BI vendor is offering a free 14-day pilot under their 1-page clickwrap if Analytics uploads last quarter’s live customer export. OK?',
    replies: [
      {
        id: 'c04-a',
        text: 'Block live customer data until Legal signs a DPA and Security reviews the vendor; let Analytics run the trial on synthetic fixtures only.',
        quality: 'optimal',
        responseText: 'Aligned—Analytics is loading anonymized sample fixtures while Legal reviews the DPA.',
      },
      {
        id: 'c04-b',
        text: 'Send the clickwrap over to my inbox and I will read through the data clauses after my afternoon meetings wrap.',
        quality: 'neutral',
        responseText: 'Sent—keeping both Analytics and the vendor stalled while it sits in the queue.',
      },
      {
        id: 'c04-c',
        text: 'Since it is a zero-dollar pilot under $5,000, let Analytics upload customer revenue rows as long as we strip out email addresses first.',
        quality: 'blunder',
        responseText: 'Compliance halted the trial—even partial customer records require a signed DPA before upload.',
      },
      {
        id: 'c04-d',
        text: 'Approve the 14-day clickwrap on condition the vendor confirms via email that they will purge our export once the pilot finishes.',
        quality: 'blunder',
        responseText: 'An email promise does not replace a Legal DPA—Procurement audit logged a formal exception.',
      },
    ],
    followUp: {
      message:
        'Analytics lead says synthetic data misses edge cases and asks if they can upload just one enterprise account’s billing history since that client is a design partner.',
      replies: [
        {
          id: 'c04-f1',
          text: 'Still no live tenant records without a signed DPA and customer subprocessor notice; replicate the edge cases in synthetic fixtures.',
          quality: 'optimal',
          responseText: 'Data engineering cloned the edge cases into synthetic data cleanly—zero compliance exposure.',
        },
        {
          id: 'c04-f2',
          text: 'Tell Analytics to pause the entire BI evaluation for this quarter until Procurement finishes its backlog.',
          quality: 'neutral',
          responseText: 'Compliant, though Analytics is annoyed the evaluation stalled.',
        },
        {
          id: 'c04-f3',
          text: 'One design-partner account is fine if Analytics obfuscates the company name before uploading to the sandbox.',
          quality: 'blunder',
          responseText: 'Billing patterns still constitute customer PII under our MSA—Legal flagged the violation.',
        },
      ],
    },
    slaMinutes: 40,
  },
  {
    templateId: 'chat-05',
    sender: 'Derek Huang',
    senderRole: 'Product Manager',
    channelLabel: '#product-launch · Internal',
    message:
      'Sales wants to showcase our unannounced Q1 AI forecasting module during today’s public recorded webinar to boost Q4 pipeline. Green light?',
    replies: [
      {
        id: 'c05-a',
        text: 'Restrict the public recording to generally available features; route Q1 roadmap previews exclusively to private NDA customer briefings.',
        quality: 'optimal',
        responseText: 'Clean call—swapped the public deck to GA capabilities and set up private NDA previews.',
      },
      {
        id: 'c05-b',
        text: 'Ask Sales to check with Product Marketing before lunch and see if they want to trim the preview down to one static slide.',
        quality: 'neutral',
        responseText: 'Looping in PMM now—still leaving the speaker deck undecided close to airtime.',
      },
      {
        id: 'c05-c',
        text: 'Allow a brief 90-second live preview as long as the presenter adds a verbal safe-harbor disclaimer before sharing the screen.',
        quality: 'blunder',
        responseText: 'A competitor clipped the public recording and prospects began demanding Q1 contractual dates.',
      },
      {
        id: 'c05-d',
        text: 'Approve the demo if Sales blurs pricing numbers and clarifies the module is targeted for early Q1 release.',
        quality: 'blunder',
        responseText: 'Naming a Q1 target date on a public recording triggered a revenue-recognition review from Legal.',
      },
    ],
    slaMinutes: 40,
  },
  {
    templateId: 'chat-06',
    sender: 'Priya Nair',
    senderRole: 'People Operations',
    channelLabel: 'DM · Confidential',
    message:
      'A manager moved an employee’s formal PIP check-in to Glass Room 3A right beside the lunch pantry because private rooms looked booked. Action?',
    replies: [
      {
        id: 'c06-a',
        text: 'Move the review immediately into an enclosed private room—bump an internal sync if needed—or switch to a confidential video room.',
        quality: 'optimal',
        responseText: 'Bumped an internal huddle out of enclosed Room 4B with privacy blinds. Great catch.',
      },
      {
        id: 'c06-b',
        text: 'Suggest the manager reschedule the performance check-in to tomorrow afternoon when more enclosed rooms open up.',
        quality: 'neutral',
        responseText: 'Pushed to tomorrow—safe on privacy, though the employee stays anxious another 24 hours.',
      },
      {
        id: 'c06-c',
        text: 'Keep Room 3A to preserve the timeline, just ask the manager to face the laptop away from the hallway and keep voices low.',
        quality: 'blunder',
        responseText: 'Half the floor saw the employee visibly upset through the glass wall—HR escalated immediately.',
      },
      {
        id: 'c06-d',
        text: 'Post a quick note in #floor4-general asking everyone to clear the pantry corridor between 12:30 and 1:00 PM for a private HR review.',
        quality: 'blunder',
        responseText: 'Announcing an HR review in a floor-wide channel breached employee confidentiality.',
      },
    ],
    slaMinutes: 38,
  },
  {
    templateId: 'chat-07',
    sender: 'Samir Patel',
    senderRole: 'Data Engineering',
    channelLabel: '#data-ops · Internal',
    message:
      'Nightly billing ETL dropped two EUR rows due to null currency codes. Patch directly in prod SQL before 11 AM close or fix in pipeline?',
    replies: [
      {
        id: 'c07-a',
        text: 'Merge the currency fallback in the ETL pipeline, run an audited backfill for the two rows, and log a source-schema ticket.',
        quality: 'optimal',
        responseText: 'Pipeline fix merged, backfill verified clean, and Finance has a full audit trail.',
      },
      {
        id: 'c07-b',
        text: 'Let tonight’s scheduled ETL cycle reprocess the two rows automatically and check tomorrow morning if the gap clears.',
        quality: 'neutral',
        responseText: 'Left the two rows stale through today’s close—Finance had to footnote the variance.',
      },
      {
        id: 'c07-c',
        text: 'Update the two currency fields directly in production SQL so Finance hits the 11 AM cutoff, then open a cleanup PR later today.',
        quality: 'blunder',
        responseText: 'Direct prod SQL edits broke SOX change-control compliance and tripped the DB audit alarm.',
      },
      {
        id: 'c07-d',
        text: 'Hardcode EUR as the global default for any null currency row in the reporting view so the dashboard balances immediately.',
        quality: 'blunder',
        responseText: 'Defaulting all nulls to EUR silently misstated three USD adjustment rows in Q3 reporting.',
      },
    ],
    slaMinutes: 40,
  },
  {
    templateId: 'chat-08',
    sender: 'Rachel Cho',
    senderRole: 'Account Director',
    channelLabel: '#deal-desk · Urgent',
    message:
      'Enterprise prospect will sign before 5 PM if we extend a 25% discount—10 points beyond my 15% approval band. How should I respond?',
    replies: [
      {
        id: 'c08-a',
        text: 'Hold your 15% band on the call while submitting a fast-track Deal Desk request tied to a 2-year commit and upfront payment.',
        quality: 'optimal',
        responseText: 'Deal Desk turned around 20% on a 2-year upfront term and the client signed cleanly.',
      },
      {
        id: 'c08-b',
        text: 'Let the prospect know standard enterprise pricing is firm at 15% and ask if they want to revisit scope next quarter.',
        quality: 'neutral',
        responseText: 'Compliant, though the prospect went cold without seeing a multi-year trade-off option.',
      },
      {
        id: 'c08-c',
        text: 'Confirm the 25% verbally so they get redlines moving before 5 PM, and submit the Deal Desk exception form right after the call.',
        quality: 'blunder',
        responseText: 'Deal Desk rejected the 25% tier—retracting a verbal commitment torched executive trust.',
      },
      {
        id: 'c08-d',
        text: 'Keep the contract at 15% off to stay within band and include three free implementation months in an email side letter.',
        quality: 'blunder',
        responseText: 'Undisclosed email side letters violate revenue-recognition controls—Finance froze the deal.',
      },
    ],
    followUp: {
      message:
        'Deal Desk came back capped at 20% max for a 2-year term. The prospect’s procurement lead asks if you can split the contract into two smaller orders so each stays under Finance review.',
      replies: [
        {
          id: 'c08-f1',
          text: 'Decline splitting orders—keep a single transparent order form at the approved 20% 2-year rate and offer phased onboarding.',
          quality: 'optimal',
          responseText: 'Procurement respected the clean structure and accepted 20% with phased onboarding.',
        },
        {
          id: 'c08-f2',
          text: 'Tell procurement the 20% offer is take-it-or-leave-it and expires at 5 PM sharp.',
          quality: 'neutral',
          responseText: 'Compliant, though the rigid ultimatum pushed signature out to next week.',
        },
        {
          id: 'c08-f3',
          text: 'Split the seats across two separate POs dated a week apart so both stay cleanly under the executive approval threshold.',
          quality: 'blunder',
          responseText: 'Structuring split POs to evade approval controls triggered an immediate Deal Desk audit.',
        },
      ],
    },
    slaMinutes: 38,
  },
  {
    templateId: 'chat-09',
    sender: 'Marcus Webb',
    senderRole: 'IT Security',
    channelLabel: '#infosec-alerts · Urgent',
    message:
      'A sales rep forwarded a suspicious DocuSign invoice link into #sales-general asking colleagues whether it looks legitimate. Guidance?',
    replies: [
      {
        id: 'c09-a',
        text: 'Tell everyone not to click, have the rep report it via Phish Alert and forward raw headers to security@northstar.com, and remove the link from channel.',
        quality: 'optimal',
        responseText: 'Link scrubbed from channel and sender domain blocked org-wide in 90 seconds.',
      },
      {
        id: 'c09-b',
        text: 'Ask the rep to delete the original email from their inbox and ignore any follow-up reminders from that sender.',
        quality: 'neutral',
        responseText: 'They deleted it, though Security never received headers to block the campaign for other reps.',
      },
      {
        id: 'c09-c',
        text: 'Have the rep open the URL inside a Chrome incognito window without signing in just to verify whether the invoice header matches our vendor.',
        quality: 'blunder',
        responseText: 'Opening the link in incognito still executed a drive-by token grabber and alerted EDR.',
      },
      {
        id: 'c09-d',
        text: 'Reply directly to the sender asking them to confirm the PO number and accounting contact before anyone clicks the DocuSign link.',
        quality: 'blunder',
        responseText: 'Replying confirmed an active corporate mailbox and escalated a targeted spear-phish wave.',
      },
    ],
    slaMinutes: 36,
  },
  {
    templateId: 'chat-10',
    sender: 'Owen Gallagher',
    senderRole: 'Customer Success',
    channelLabel: '#renewals-risk · Internal',
    message:
      'Our executive champion at Helix Logistics resigned yesterday and their $110k renewal lands in 30 days. Recommended next move?',
    replies: [
      {
        id: 'c10-a',
        text: 'Map remaining stakeholders today, send a concise 1-page ROI impact brief, and request an executive alignment intro within 48 hours.',
        quality: 'optimal',
        responseText: 'Their VP Ops loved the ROI recap and booked an alignment session for Thursday morning.',
      },
      {
        id: 'c10-b',
        text: 'Trigger the standard 30-day automated renewal notice early and monitor whether their AP contact opens the quote.',
        quality: 'neutral',
        responseText: 'Quote sent—no engagement yet and we still lack an executive sponsor.',
      },
      {
        id: 'c10-c',
        text: 'Give their team two weeks to backfill the role before reaching out so we do not look pushy during a leadership transition.',
        quality: 'blunder',
        responseText: 'A rival vendor ran an executive workshop during those two weeks and put the renewal at risk.',
      },
      {
        id: 'c10-d',
        text: 'Message the departing champion’s personal LinkedIn asking them to forward internal Helix budget notes before their laptop is wiped.',
        quality: 'blunder',
        responseText: 'Soliciting confidential customer files from a departing employee sparked a legal complaint.',
      },
    ],
    followUp: {
      message:
        'Helix’s interim director asks us to share usage stats from two other logistics customers so they can benchmark their own adoption before renewing.',
      replies: [
        {
          id: 'c10-f1',
          text: 'Share only aggregated, anonymized industry benchmark ranges—never individual customer names or usage figures.',
          quality: 'optimal',
          responseText: 'Anonymized benchmarks satisfied their director cleanly with zero NDA risk.',
        },
        {
          id: 'c10-f2',
          text: 'Decline the benchmark request altogether and redirect them back to their own quarterly usage report.',
          quality: 'neutral',
          responseText: 'Safe on confidentiality, though they still wanted broader peer context.',
        },
        {
          id: 'c10-f3',
          text: 'Share two peer logistics accounts’ adoption percentages verbally on the call as long as we leave them off the slides.',
          quality: 'blunder',
          responseText: 'Disclosing named customer telemetry—even verbally—breached mutual NDAs.',
        },
      ],
    },
    slaMinutes: 40,
  },
  {
    templateId: 'chat-11',
    sender: 'Lydia Chen',
    senderRole: 'FP&A Manager',
    channelLabel: '#finops-cloud · Internal',
    message:
      'FinOps flagged a $3,200/mo staging cluster still idling from last quarter’s load test. Should we shut it down now?',
    replies: [
      {
        id: 'c11-a',
        text: 'Take a config snapshot, verify idle status with the owning infra lead in #infra-ops, and schedule automated teardown for 4 PM today.',
        quality: 'optimal',
        responseText: 'Infra confirmed idle, snapshot archived, and we saved $38.4k annualized cleanly.',
      },
      {
        id: 'c11-b',
        text: 'Add the cluster to next month’s cloud-efficiency review agenda so Engineering can evaluate it during sprint planning.',
        quality: 'neutral',
        responseText: 'Logged for next month—burning another full billing cycle in the meantime.',
      },
      {
        id: 'c11-c',
        text: 'Terminate the cluster immediately to stop the billing bleed today and drop an FYI note in #infra-ops afterward.',
        quality: 'blunder',
        responseText: 'QA was running a pre-release billing migration rehearsal on node-3 and lost 6 hours of work.',
      },
      {
        id: 'c11-d',
        text: 'Reassign the cluster’s cost tag from Ops to Engineering’s R&D budget so our departmental cloud variance stays green this quarter.',
        quality: 'blunder',
        responseText: 'Shifting idle spend across cost centers without approval got flagged in FP&A reconciliation.',
      },
    ],
    slaMinutes: 40,
  },
  {
    templateId: 'chat-12',
    sender: 'Grace Lindqvist',
    senderRole: 'Regional Ops Lead',
    channelLabel: '#ap-exceptions · Internal',
    message:
      'Two contractors submitted matching $410 receipts for the same client dinner on Tuesday night. How should AP handle both claims?',
    replies: [
      {
        id: 'c12-a',
        text: 'Place both claims on hold, request the cardholder statement line from each contractor, and reimburse only the verified payer.',
        quality: 'optimal',
        responseText: 'Honest mix-up cleared in 5 minutes—only the cardholder was reimbursed with full audit proof.',
      },
      {
        id: 'c12-b',
        text: 'Auto-reject both claims without commentary and let whichever contractor actually paid resubmit in next week’s cycle.',
        quality: 'neutral',
        responseText: 'Avoided double payout, though both contractors pinged back frustrated and confused.',
      },
      {
        id: 'c12-c',
        text: 'Split the $410 receipt 50/50 across both contractors so neither faces an out-of-pocket delay before Friday payroll.',
        quality: 'blunder',
        responseText: 'Splitting a single receipt without cardholder proof created an undocumented payout exception.',
      },
      {
        id: 'c12-d',
        text: 'Approve the claim submitted first since timestamps usually identify the cardholder, and flag the second for review next month.',
        quality: 'blunder',
        responseText: 'The first submitter had photographed their colleague’s receipt—AP paid the wrong contractor.',
      },
    ],
    slaMinutes: 42,
  },
  {
    templateId: 'chat-13',
    sender: 'Trevor Knox',
    senderRole: 'Revenue Operations',
    channelLabel: '#revops-crm · Urgent',
    message:
      'A sales rep accidentally imported 800 duplicate leads into CRM 20 minutes before the weekly executive pipeline snapshot locks. Move?',
    replies: [
      {
        id: 'c13-a',
        text: 'Roll back via the CRM import batch ID before running the weekly snapshot, verify record counts, and send the rep the dedupe template.',
        quality: 'optimal',
        responseText: 'Batch rolled back cleanly in 3 minutes—executive pipeline snapshot stayed 100% accurate.',
      },
      {
        id: 'c13-b',
        text: 'Ask the rep to filter their own leads and manually delete the duplicates before we try running the snapshot later today.',
        quality: 'neutral',
        responseText: 'Manual cleanup will take hours and delay the executive snapshot.',
      },
      {
        id: 'c13-c',
        text: 'Run the scheduled snapshot on time so leadership gets their deck promptly, and add an errata footnote correcting the 800 duplicates next week.',
        quality: 'blunder',
        responseText: 'Publishing inflated pipeline figures into the board prep deck triggered an exec fire drill.',
      },
      {
        id: 'c13-d',
        text: 'Bulk-delete all leads created in the last hour across CRM to wipe the duplicates fast before the snapshot cron fires.',
        quality: 'blunder',
        responseText: 'That wiped 42 legitimate inbound enterprise demo requests alongside the duplicate import.',
      },
    ],
    slaMinutes: 38,
  },
  {
    templateId: 'chat-14',
    sender: 'Monica Reyes',
    senderRole: 'Partner Alliances',
    channelLabel: '#partner-external',
    message:
      'A channel partner asked for our customer logo deck to pitch their prospects today, without specifying which accounts have public logo rights.',
    replies: [
      {
        id: 'c14-a',
        text: 'Send only the Legal- and Marketing-cleared public reference logo pack and note that no unlisted customer names may be added.',
        quality: 'optimal',
        responseText: 'Sent the pre-cleared public reference deck—partner is happy and zero NDA risk.',
      },
      {
        id: 'c14-b',
        text: 'Tell the partner Northstar does not share customer logo slides externally and suggest they rely on generic vertical stats.',
        quality: 'neutral',
        responseText: 'Protected NDAs, though the partner was disappointed we did not share public references.',
      },
      {
        id: 'c14-c',
        text: 'Share our internal Q3 enterprise logo slide with a reminder to remove any accounts marked confidential before presenting externally.',
        quality: 'blunder',
        responseText: 'The partner forwarded the unedited slide—two NDA-restricted logos landed in an external pitch.',
      },
      {
        id: 'c14-d',
        text: 'Send our top ten accounts by ARR since our largest enterprise customers generally appreciate co-marketing visibility.',
        quality: 'blunder',
        responseText: 'Three of our top ten accounts have strict zero-publicity clauses—Legal opened an incident.',
      },
    ],
    slaMinutes: 42,
  },
  {
    templateId: 'chat-15',
    sender: 'Arthur Pendelton',
    senderRole: 'Facilities Manager',
    channelLabel: 'DM · Building Ops',
    message:
      'Hey James, overnight crew found a cracked silver wristwatch and a tarnished tie clip wedged near the Server Annex B drain. Should I log a Metro PD incident or route them to you first?',
    replies: [
      {
        id: 'c15-a',
        text: 'Drop the sealed bag at my desk first—I will cross-check overnight contractor sign-in logs before deciding whether Security needs to escalate.',
        quality: 'optimal',
        responseText: 'Left the sealed envelope by DESKTOP-OPS-4082. Oddly enough, the engraving matches Daniel’s initials.',
      },
      {
        id: 'c15-b',
        text: 'Log both items into the Floor 4 Lost & Found locker under routine holiday maintenance until Monday morning.',
        quality: 'neutral',
        responseText: 'Tagged in Locker 4. Building Security might still question why it was found by the Annex drain.',
      },
      {
        id: 'c15-c',
        text: 'Dispose of both damaged items with the holiday carpet waste—there is no reason to clutter building incident reports over lost jewelry.',
        quality: 'blunder',
        responseText: 'Arthur flagged that request as a property-protocol violation and copied HR Security.',
      },
      {
        id: 'c15-d',
        text: 'Post a photo of the watch and tie clip in #floor4-general right away to see if anyone from yesterday’s late shift claims them.',
        quality: 'blunder',
        responseText: 'Half the floor recognized Daniel Mercer’s watch immediately—Security locked down Annex B.',
      },
    ],
    slaMinutes: 40,
  },
  {
    templateId: 'chat-16',
    sender: 'Elena Morales',
    senderRole: 'Finance Controller',
    channelLabel: 'DM · Finance Audit',
    message:
      'Quick question—Daniel Mercer opened a draft exception on an $18,400 payout to "Kestrel Advisory" at 11:20 PM, then resigned overnight. Did he hand you his audit notes?',
    replies: [
      {
        id: 'c16-a',
        text: 'During our 11:30 PM sync he confirmed Kestrel Advisory was a staging-test duplicate and closed his draft exception before logging off.',
        quality: 'optimal',
        responseText: 'Strange—his voicemail sounded urgent earlier, though closing a duplicate test explains the ledger note.',
      },
      {
        id: 'c16-b',
        text: 'I have not opened his handover folder yet; let me scan the shared Finance drive after lunch and send whatever is in there.',
        quality: 'neutral',
        responseText: 'Okay, ping me once you look—the approval hash on that draft ended in 4082.',
      },
      {
        id: 'c16-c',
        text: 'Purge the Kestrel Advisory draft line from the AP log now so external auditors do not waste time chasing a retired test entry.',
        quality: 'blunder',
        responseText: 'Asking Finance to delete an audit log triggered an immediate SOX Compliance escalation.',
      },
      {
        id: 'c16-d',
        text: 'Reclassify the $18,400 Kestrel payout under miscellaneous IT consulting so Q4 close stays balanced without reopening Daniel’s ticket.',
        quality: 'blunder',
        responseText: 'Reclassifying an unverified vendor disbursement without backup docs triggered an internal audit freeze.',
      },
    ],
    followUp: {
      message:
        'Follow-up: AP says the Kestrel Advisory approval token actually bears badge ID JM-4082 at 11:48 PM. Should I include that timestamp in the external audit binder?',
      replies: [
        {
          id: 'c16-f1',
          text: 'Keep the automated reversal log intact in the binder and attach the standard test-environment sign-off memo so audit trail stays unbroken.',
          quality: 'optimal',
          responseText: 'Makes sense—attaching the test-reversal memo keeps the binder clean without further questions.',
        },
        {
          id: 'c16-f2',
          text: 'Leave the timestamp blank for now until Legal reviews Daniel’s exit paperwork next week.',
          quality: 'neutral',
          responseText: 'Holding the binder page open—auditors may still follow up on badge 4082 Monday.',
        },
        {
          id: 'c16-f3',
          text: 'Swap the approver field in the binder to DM-4081 since Daniel originally initiated the draft before his resignation.',
          quality: 'blunder',
          responseText: 'Altering an approver ID in an audit binder is a terminable SOX offense—Compliance locked your session.',
        },
      ],
    },
    slaMinutes: 40,
  },
];

export const CROSS_APP_CHAT_TEMPLATES: readonly CrossAppPromptTemplate[] = [
  {
    templateId: 'xapp-01',
    sender: 'Elena Morales',
    senderRole: 'Finance Controller',
    buildMessage: (sheetFile, metricLabel) =>
      `Quick check before the steering deck locks — what is the ${metricLabel} in ${sheetFile}?`,
    slaMinutes: 54,
  },
  {
    templateId: 'xapp-02',
    sender: 'Hannah Brooks',
    senderRole: 'VP Sales',
    buildMessage: (sheetFile, metricLabel) =>
      `Stepping into leadership sync. Can you drop the ${metricLabel} from ${sheetFile} here?`,
    slaMinutes: 50,
  },
  {
    templateId: 'xapp-03',
    sender: 'Lydia Chen',
    senderRole: 'FP&A Manager',
    buildMessage: (sheetFile, metricLabel) =>
      `Reconciling the executive summary — please confirm the ${metricLabel} in ${sheetFile}.`,
    slaMinutes: 54,
  },
  {
    templateId: 'xapp-04',
    sender: 'David Park',
    senderRole: 'Director of Ops',
    buildMessage: (sheetFile, metricLabel) =>
      `Need a fast verification for the board memo: what is the ${metricLabel} in ${sheetFile}?`,
    slaMinutes: 48,
  },
];

export const CROSS_APP_PROMPT_TEMPLATES = CROSS_APP_CHAT_TEMPLATES;

export function createOnboardingChatTask(id: string, createdAtMin: number): ChatTask {
  return {
    id,
    app: 'chat',
    sender: 'Henry Wong',
    senderRole: 'Operations Lead',
    channelLabel: 'DM · Day 1 Onboarding',
    kind: 'onboarding',
    message:
      'Nice work on the sheet audit and weekly calendar, James! Quick cross-app check: what is the verified Q3 APAC Revenue Total from Q3_APAC_Summary.xlsx?',
    expectedValue: '$482,500',
    sourceSheetName: 'Q3_APAC_Summary.xlsx',
    sourceMetricLabel: 'Q3 APAC Revenue Total',
    createdAtMin,
    dueAtMin: createdAtMin + 120,
    status: 'pending',
  };
}
