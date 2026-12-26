import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Inbox,
  Mail,
  Reply,
  Send,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import type { MailTask } from '../../domain/types';
import { formatShiftTime, getToolRemainingRunUses } from '../../engine/simulation';
import { useDesktopStore } from '../../store/desktopStore';
import { useGameStore } from '../../store/gameStore';

type MailFolder = 'inbox' | 'sent';

interface LastSentSummary {
  subject: string;
  wpm: number;
  accuracyPct: number;
}

interface SecurityFeedbackBanner {
  tone: 'success' | 'warning' | 'danger';
  message: string;
}

function deriveSenderHandle(from: string): string {
  const cleaned = from
    .replace(/\([^)]*\)/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '');
  return cleaned || 'mail';
}

function sortPendingMails(mails: readonly MailTask[]): MailTask[] {
  return [...mails].sort((a, b) => {
    if (a.dueAtMin !== b.dueAtMin) {
      return a.dueAtMin - b.dueAtMin;
    }
    if (a.importance !== b.importance) {
      return a.importance === 'high' ? -1 : 1;
    }
    return a.createdAtMin - b.createdAtMin;
  });
}

function countCorrectChars(typed: string, template: string): number {
  let correct = 0;
  const len = Math.min(typed.length, template.length);
  for (let i = 0; i < len; i += 1) {
    if (typed[i] === template[i]) {
      correct += 1;
    }
  }
  return correct;
}

function computeLiveWpm(correctChars: number, startedAtMs: number | null, nowMs: number): number {
  if (startedAtMs === null || correctChars <= 0) {
    return 0;
  }
  const elapsedMin = Math.max(0.02, (nowMs - startedAtMs) / 60000);
  return Math.round(correctChars / 5 / elapsedMin);
}

function computeDraftAccuracy(totalKeystrokes: number, typos: number): number {
  if (totalKeystrokes <= 0) {
    return 100;
  }
  const clean = Math.max(0, totalKeystrokes - typos);
  return Math.round((clean / totalKeystrokes) * 100);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? 'M';
  const second = parts[1]?.[0] ?? '';
  return (first + second).toUpperCase();
}

export function MailApp() {
  const sim = useGameStore((s) => s.sim);
  const submitMailReply = useGameStore((s) => s.submitMailReply);
  const submitMailPhishingReport = useGameStore((s) => s.submitMailPhishingReport);
  const triggerTool = useGameStore((s) => s.triggerTool);
  const focusedApp = useDesktopStore((s) => s.focusedApp);

  const [folder, setFolder] = useState<MailFolder>('inbox');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [typedText, setTypedText] = useState('');
  const [startedAtMs, setStartedAtMs] = useState<number | null>(null);
  const [totalKeystrokes, setTotalKeystrokes] = useState(0);
  const [typos, setTypos] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isComposerFocused, setIsComposerFocused] = useState(false);
  const [lastSent, setLastSent] = useState<LastSentSummary | null>(null);
  const [securityBanner, setSecurityBanner] = useState<SecurityFeedbackBanner | null>(null);

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const submittedTaskIdRef = useRef<string | null>(null);

  const mailTasks = useMemo(
    () => sim.tasks.filter((t): t is MailTask => t.app === 'mail'),
    [sim.tasks]
  );

  const pendingMails = useMemo(
    () => sortPendingMails(mailTasks.filter((t) => t.status === 'pending')),
    [mailTasks]
  );

  const sentMails = useMemo(
    () => [...mailTasks.filter((t) => t.status === 'completed')].reverse(),
    [mailTasks]
  );

  const visibleList = folder === 'inbox' ? pendingMails : sentMails;

  const activeMail = useMemo(() => {
    if (selectedId) {
      const match = visibleList.find((m) => m.id === selectedId);
      if (match) {
        return match;
      }
    }
    return visibleList[0] ?? null;
  }, [selectedId, visibleList]);

  useEffect(() => {
    if (activeMail && activeMail.id !== selectedId) {
      setSelectedId(activeMail.id);
    } else if (!activeMail && selectedId !== null) {
      setSelectedId(null);
    }
  }, [activeMail, selectedId]);

  const activeTaskId = activeMail?.id ?? null;

  useEffect(() => {
    setTypedText('');
    setStartedAtMs(null);
    setTotalKeystrokes(0);
    setTypos(0);
    submittedTaskIdRef.current = null;
  }, [activeTaskId]);

  useEffect(() => {
    if (startedAtMs === null || typedText.length === 0) {
      return;
    }
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => window.clearInterval(timer);
  }, [startedAtMs, typedText.length]);

  useEffect(() => {
    if (focusedApp === 'mail' && folder === 'inbox' && activeMail?.status === 'pending') {
      inputRef.current?.focus();
    }
  }, [focusedApp, folder, activeTaskId, activeMail?.status]);

  const focusComposer = () => {
    const el = inputRef.current;
    if (!el) {
      return;
    }
    el.focus();
    const end = el.value.length;
    el.setSelectionRange(end, end);
  };

  const finalizeMail = (task: MailTask, finalTyped: string, finalKeystrokes: number, finalTypos: number, startMs: number | null) => {
    if (submittedTaskIdRef.current === task.id) {
      return;
    }
    submittedTaskIdRef.current = task.id;
    const now = Date.now();
    const effectiveStart = startMs ?? now - 1500;
    const correctChars = countCorrectChars(finalTyped, task.replyTemplate);
    const wpm = computeLiveWpm(correctChars, effectiveStart, now);
    const accuracyPct = computeDraftAccuracy(finalKeystrokes, finalTypos);

    const events = submitMailReply(task.id, {
      wpm,
      charsTyped: task.replyTemplate.length,
      typos: finalTypos,
    });
    const failedPhishing = events.some((ev) => ev.kind === 'phishing_failed');
    if (failedPhishing) {
      setLastSent(null);
      setSecurityBanner({
        tone: 'danger',
        message: 'IT Security Drill Failed — Reported to InfoSec (-6 KPI)',
      });
    } else {
      setSecurityBanner(null);
      setLastSent({
        subject: task.subject,
        wpm,
        accuracyPct,
      });
    }
  };

  const handleComposerChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (!activeMail || activeMail.status !== 'pending') {
      return;
    }
    const template = activeMail.replyTemplate;
    const sanitized = e.target.value.replace(/[\r\n]/g, '').slice(0, template.length);
    const now = Date.now();

    let nextStartMs = startedAtMs;
    let nextKeystrokes = totalKeystrokes;
    let nextTypos = typos;

    if (sanitized.length > typedText.length) {
      if (nextStartMs === null) {
        nextStartMs = now;
        setStartedAtMs(now);
      }
      const addedCount = sanitized.length - typedText.length;
      nextKeystrokes += addedCount;
      for (let i = typedText.length; i < sanitized.length; i += 1) {
        if (sanitized[i] !== template[i]) {
          nextTypos += 1;
        }
      }
      setTotalKeystrokes(nextKeystrokes);
      setTypos(nextTypos);
    }

    setNowMs(now);
    setTypedText(sanitized);

    if (sanitized === template) {
      finalizeMail(activeMail, sanitized, nextKeystrokes, nextTypos, nextStartMs);
    }
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!activeMail || activeMail.status !== 'pending') {
      return;
    }

    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'Home') {
      e.preventDefault();
      const end = e.currentTarget.value.length;
      e.currentTarget.setSelectionRange(end, end);
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      if (typedText === activeMail.replyTemplate) {
        finalizeMail(activeMail, typedText, totalKeystrokes, typos, startedAtMs);
      }
    }
  };

  const handleQuickTemplate = () => {
    const result = triggerTool('quick_template');
    if (result.activated) {
      setSecurityBanner(null);
      setLastSent({
        subject: 'Quick Template Auto-Reply',
        wpm: 95,
        accuracyPct: 100,
      });
    } else if (result.reason) {
      setSecurityBanner({
        tone: 'warning',
        message: result.reason,
      });
    }
  };

  const handleReportPhishing = () => {
    if (!activeMail || activeMail.status !== 'pending') {
      return;
    }
    const result = submitMailPhishingReport(activeMail.id);
    if (result.accepted && result.wasPhishing) {
      setLastSent(null);
      setSecurityBanner({
        tone: 'success',
        message: 'Phishing reported to InfoSec (+280 pts, +8 KPI)',
      });
    } else if (!result.accepted && !result.wasPhishing) {
      setSecurityBanner({
        tone: 'warning',
        message: 'False positive: verified colleague email (-3 KPI)',
      });
    }
  };

  const quickTool = sim.tools.quick_template;
  const quickRunCap = quickTool.runCap;
  const quickUsesLeft = getToolRemainingRunUses(quickTool);
  const quickCapReached = quickRunCap !== null && quickUsesLeft <= 0;
  const quickToolCooling = quickTool.cooldownRemainingSec > 0;
  const quickToolDisabled =
    quickCapReached || quickTool.charges <= 0 || pendingMails.length === 0 || quickToolCooling;

  const isExactMatch =
    activeMail !== null &&
    activeMail.status === 'pending' &&
    typedText === activeMail.replyTemplate;

  const liveCorrect =
    activeMail && activeMail.status === 'pending'
      ? countCorrectChars(typedText, activeMail.replyTemplate)
      : 0;
  const liveWpm = computeLiveWpm(liveCorrect, startedAtMs, nowMs);
  const liveAccuracy = computeDraftAccuracy(totalKeystrokes, typos);

  const hasMismatchBeforeCursor =
    activeMail !== null &&
    activeMail.status === 'pending' &&
    liveCorrect < typedText.length;

  return (
    <div className="flex h-full flex-col bg-white text-[#201F1E] select-none font-sans text-[13px]">
      <div className="flex h-10 shrink-0 items-center justify-between bg-[#0078D4] px-3 text-white">
        <div className="flex items-center gap-2">
          <Mail className="h-4 w-4 text-white/95" />
          <span className="text-[13px] font-semibold tracking-tight">Mail 365</span>
          <span className="ml-1 rounded bg-white/15 px-1.5 py-0.5 text-[11px] font-normal text-white/90">
            WorkHub Exchange
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-white/90 tabular-nums">
          <span>{pendingMails.length} pending</span>
          <span className="text-white/40">|</span>
          <span>{formatShiftTime(sim.shiftMinutes)}</span>
        </div>
      </div>

      <div className="flex h-10 shrink-0 items-center gap-1.5 border-b border-[#E1DFDD] bg-[#F3F2F1] px-2.5">
        <button
          type="button"
          onClick={focusComposer}
          disabled={!activeMail || activeMail.status !== 'pending'}
          className="inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[12px] font-medium text-[#201F1E] transition-colors hover:bg-[#E1DFDD]/70 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Reply className="h-3.5 w-3.5 text-[#0078D4]" />
          Reply
        </button>

        <div className="mx-1 h-5 w-px bg-[#D2D0CE]" />

        <button
          type="button"
          onClick={handleQuickTemplate}
          disabled={quickToolDisabled}
          title={
            quickRunCap !== null
              ? quickCapReached
                ? `Quick Template shift limit reached (${quickTool.usesThisRun}/${quickRunCap} used).`
                : `Ready charges: ${quickTool.charges} · Remaining shift cap: ${quickUsesLeft}/${quickRunCap}`
              : `Ready charges: ${quickTool.charges}`
          }
          className="inline-flex items-center gap-1.5 rounded border border-[#C8C6C4] bg-white px-2.5 py-1 text-[12px] font-medium text-[#201F1E] shadow-2xs transition-colors hover:border-[#0078D4] hover:bg-[#EFF6FC] disabled:cursor-not-allowed disabled:border-[#E1DFDD] disabled:bg-[#F3F2F1] disabled:text-[#A19F9D]"
        >
          <Zap className="h-3.5 w-3.5 text-[#0078D4]" />
          <span className="tabular-nums">
            {quickCapReached && quickRunCap !== null
              ? `Template Limit (0/${quickRunCap} left)`
              : quickToolCooling
                ? quickRunCap !== null
                  ? `Quick Template (${Math.ceil(quickTool.cooldownRemainingSec)}s · ${quickUsesLeft}/${quickRunCap} left)`
                  : `Quick Template (${Math.ceil(quickTool.cooldownRemainingSec)}s)`
                : quickRunCap !== null
                  ? `Quick Template (${quickTool.charges} ready · ${quickUsesLeft}/${quickRunCap} left)`
                  : `Quick Template (${quickTool.charges})`}
          </span>
        </button>

        <button
          type="button"
          onClick={handleReportPhishing}
          disabled={!activeMail || activeMail.status !== 'pending'}
          className="inline-flex items-center gap-1.5 rounded border border-[#E6B8BC] bg-white px-2.5 py-1 text-[12px] font-medium text-[#A4262C] shadow-2xs transition-colors hover:border-[#A4262C] hover:bg-[#FDE7E9] disabled:cursor-not-allowed disabled:border-[#E1DFDD] disabled:bg-[#F3F2F1] disabled:text-[#A19F9D]"
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          <span>Report Phishing</span>
        </button>

        {lastSent && !securityBanner && (
          <div className="ml-auto flex items-center gap-1.5 text-[11px] text-[#107C41] tabular-nums">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span className="max-w-[240px] truncate">
              Sent · {lastSent.wpm} WPM · {lastSent.accuracyPct}%
            </span>
          </div>
        )}
      </div>

      {securityBanner && (
        <div
          className={`flex shrink-0 items-center justify-between gap-2 border-b px-3 py-1.5 text-[12px] font-medium ${
            securityBanner.tone === 'success'
              ? 'border-[#9FD89F] bg-[#DFF6DD] text-[#0B5A2E]'
              : securityBanner.tone === 'warning'
                ? 'border-[#F2D398] bg-[#FFF8E6] text-[#7A4F01]'
                : 'border-[#F1707B]/60 bg-[#FDE7E9] text-[#A4262C]'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            {securityBanner.tone === 'success' ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#107C41]" />
            ) : (
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{securityBanner.message}</span>
          </span>
          <button
            type="button"
            onClick={() => setSecurityBanner(null)}
            className="text-[11px] opacity-75 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside className="flex w-36 shrink-0 flex-col border-r border-[#E1DFDD] bg-[#FAF9F8] p-1.5">
          <div className="px-2 py-1 text-[10px] font-semibold tracking-wider text-[#605E5C] uppercase">
            Folders
          </div>
          <button
            type="button"
            onClick={() => setFolder('inbox')}
            className={`flex items-center justify-between rounded px-2 py-1.5 text-[12px] transition-colors ${
              folder === 'inbox'
                ? 'bg-[#EFF6FC] font-semibold text-[#0078D4]'
                : 'text-[#323130] hover:bg-[#EDEBE9]'
            }`}
          >
            <span className="flex items-center gap-2">
              <Inbox className="h-3.5 w-3.5" />
              Inbox
            </span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                pendingMails.length > 0
                  ? 'bg-[#0078D4] font-semibold text-white'
                  : 'text-[#605E5C]'
              }`}
            >
              {pendingMails.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFolder('sent')}
            className={`mt-0.5 flex items-center justify-between rounded px-2 py-1.5 text-[12px] transition-colors ${
              folder === 'sent'
                ? 'bg-[#EFF6FC] font-semibold text-[#0078D4]'
                : 'text-[#323130] hover:bg-[#EDEBE9]'
            }`}
          >
            <span className="flex items-center gap-2">
              <Send className="h-3.5 w-3.5" />
              Sent
            </span>
            <span className="px-1.5 py-0.5 text-[11px] text-[#605E5C] tabular-nums">
              {sentMails.length}
            </span>
          </button>
        </aside>

        <section className="flex w-64 shrink-0 flex-col border-r border-[#E1DFDD] bg-white">
          <div className="flex h-8 shrink-0 items-center justify-between border-b border-[#EDEBE9] px-3 text-[11px] font-semibold text-[#605E5C]">
            <span>{folder === 'inbox' ? 'Focused Inbox' : 'Sent Items'}</span>
            <span className="font-normal tabular-nums">{visibleList.length} items</span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#EDEBE9]">
            {visibleList.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center px-4 text-center text-[#605E5C]">
                <CheckCircle2 className="mb-2 h-6 w-6 text-[#107C41]/70" />
                <div className="text-[12px] font-medium text-[#323130]">
                  {folder === 'inbox' ? 'Inbox is clear' : 'No sent emails yet'}
                </div>
                <div className="mt-0.5 text-[11px] text-[#605E5C]">
                  {folder === 'inbox'
                    ? 'New messages will arrive during your shift.'
                    : 'Completed replies will appear here.'}
                </div>
              </div>
            ) : (
              visibleList.map((mail) => {
                const isSelected = activeMail?.id === mail.id;
                const minsLeft = mail.dueAtMin - sim.shiftMinutes;
                const isUrgentDue = mail.status === 'pending' && minsLeft <= 20;

                return (
                  <button
                    key={mail.id}
                    type="button"
                    onClick={() => setSelectedId(mail.id)}
                    className={`relative flex w-full flex-col gap-0.5 border-l-[3px] px-3 py-2.5 text-left transition-colors ${
                      isSelected
                        ? 'border-l-[#0078D4] bg-[#EFF6FC]'
                        : 'border-l-transparent bg-white hover:bg-[#FAF9F8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="flex min-w-0 items-center gap-1.5">
                        {mail.importance === 'high' && (
                          <span
                            title="High Importance"
                            className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-xs bg-[#FDE7E9] text-[11px] font-bold text-[#A4262C]"
                          >
                            !
                          </span>
                        )}
                        <span className="truncate text-[12px] font-semibold text-[#201F1E]">
                          {mail.from}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 text-[10px] tabular-nums ${
                          isUrgentDue
                            ? 'font-semibold text-[#A4262C]'
                            : 'text-[#605E5C]'
                        }`}
                      >
                        {mail.status === 'pending'
                          ? `Due ${formatShiftTime(mail.dueAtMin)}`
                          : formatShiftTime(mail.createdAtMin)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-[12px] font-medium text-[#323130]">
                        {mail.subject}
                      </span>
                      {mail.mailKind === 'quick' && mail.status === 'pending' && (
                        <span className="shrink-0 rounded bg-[#EFF6FC] px-1.5 py-0.5 text-[9.5px] font-semibold text-[#0078D4]">
                          Quick Reply
                        </span>
                      )}
                    </div>
                    <div className="line-clamp-1 text-[11px] text-[#605E5C]">
                      {mail.incomingBody}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        <main className="flex min-w-0 flex-1 flex-col bg-[#FAF9F8]">
          {!activeMail ? (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-[#605E5C]">
              <Mail className="mb-2 h-8 w-8 text-[#C8C6C4]" />
              <div className="text-[13px] font-semibold text-[#323130]">
                Select a message to read
              </div>
              <div className="mt-1 text-[12px]">
                {pendingMails.length === 0
                  ? 'All incoming mail has been handled.'
                  : 'Choose an email from the inbox to start replying.'}
              </div>
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4 gap-3">
              <div className="rounded border border-[#E1DFDD] bg-white p-3.5 shadow-2xs">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {activeMail.importance === 'high' && (
                        <span className="inline-flex items-center gap-1 rounded bg-[#FDE7E9] px-1.5 py-0.5 text-[10px] font-semibold text-[#A4262C]">
                          <AlertCircle className="h-3 w-3" />
                          High Importance
                        </span>
                      )}
                      {activeMail.mailKind === 'quick' && (
                        <span className="inline-flex items-center gap-1 rounded bg-[#EFF6FC] px-1.5 py-0.5 text-[10px] font-semibold text-[#0078D4]">
                          Quick Reply
                        </span>
                      )}
                      <h2 className="truncate text-[15px] font-semibold text-[#201F1E]">
                        {activeMail.subject}
                      </h2>
                    </div>

                    <div className="mt-2 flex items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0078D4]/12 text-[11px] font-semibold text-[#0078D4]">
                        {getInitials(activeMail.from)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px]">
                          <span className="font-semibold text-[#201F1E]">
                            {activeMail.from}
                          </span>
                          <span className="font-mono text-[11px] text-[#605E5C] select-text">
                            &lt;{deriveSenderHandle(activeMail.from)}@{activeMail.senderDomain}&gt;
                          </span>
                        </div>
                        <div className="text-[11px] text-[#605E5C]">
                          {activeMail.fromRole} · Received {formatShiftTime(activeMail.createdAtMin)}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    {activeMail.status === 'pending' ? (
                      <div className="inline-flex items-center gap-1 rounded border border-[#E1DFDD] bg-[#FAF9F8] px-2 py-1 text-[11px] font-medium text-[#323130] tabular-nums">
                        <Clock className="h-3 w-3 text-[#0078D4]" />
                        Due by {formatShiftTime(activeMail.dueAtMin)}
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1 rounded bg-[#DFF6DD] px-2 py-1 text-[11px] font-medium text-[#107C41]">
                        <CheckCircle2 className="h-3 w-3" />
                        Replied
                      </div>
                    )}
                  </div>
                </div>

                {activeMail.senderDomain !== 'northstar.com' && (
                  <div className="mt-3 flex items-center gap-2 rounded border border-[#F2D398] bg-[#FFF8E6] px-3 py-1.5 text-[11.5px] text-[#7A4F01]">
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#8A5A00]" />
                    <span>
                      <strong>External sender: {activeMail.senderDomain}</strong> — Verify sender
                      domain and request authenticity before replying.
                    </span>
                  </div>
                )}

                <div className="mt-3 border-t border-[#EDEBE9] pt-3 text-[13px] leading-relaxed text-[#323130] select-text">
                  {activeMail.incomingBody}
                </div>

                {activeMail.crossAppHint && (
                  <div className="mt-3 rounded border-l-[3px] border-[#0078D4] bg-[#EFF6FC] px-3 py-2 text-[12px] text-[#201F1E]">
                    <span className="font-semibold text-[#0078D4]">Reference Note: </span>
                    {activeMail.crossAppHint}
                  </div>
                )}
              </div>

              {activeMail.status === 'pending' ? (
                <div className="flex flex-1 flex-col rounded border border-[#E1DFDD] bg-white shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-[#EDEBE9] bg-[#FAF9F8] px-3.5 py-2 text-[12px]">
                    <div className="flex shrink-0 items-center gap-2 text-[#605E5C]">
                      <Reply className="h-3.5 w-3.5 text-[#0078D4]" />
                      <span>
                        To: <strong className="font-semibold text-[#201F1E]">{activeMail.from}</strong>
                      </span>
                    </div>
                    <span className="text-[11px] text-[#605E5C]">
                      Type the exact response below to send automatically
                    </span>
                  </div>

                  <div
                    onClick={focusComposer}
                    className={`relative flex-1 cursor-text p-4 transition-colors ${
                      isComposerFocused ? 'bg-white ring-1 ring-inset ring-[#0078D4]/40' : 'bg-white'
                    }`}
                  >
                    <textarea
                      ref={inputRef}
                      value={typedText}
                      onChange={handleComposerChange}
                      onKeyDown={handleComposerKeyDown}
                      onClick={(e) => {
                        const end = e.currentTarget.value.length;
                        e.currentTarget.setSelectionRange(end, end);
                      }}
                      onFocus={(e) => {
                        setIsComposerFocused(true);
                        const end = e.currentTarget.value.length;
                        e.currentTarget.setSelectionRange(end, end);
                      }}
                      onBlur={() => setIsComposerFocused(false)}
                      spellCheck={false}
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="off"
                      aria-label="Email reply composer"
                      className="absolute inset-0 h-full w-full resize-none opacity-0 cursor-text"
                    />

                    <div className="pointer-events-none font-sans text-[14px] leading-[1.7] tracking-[0.005em] whitespace-pre-wrap break-words">
                      {Array.from(activeMail.replyTemplate).map((expectedChar, idx) => {
                        const isCursor = idx === typedText.length;
                        let charNode: React.ReactNode;

                        if (idx < typedText.length) {
                          const typedChar = typedText[idx];
                          if (typedChar === expectedChar) {
                            charNode = (
                              <span className="text-[#1F2937]">{expectedChar}</span>
                            );
                          } else {
                            charNode = (
                              <span className="rounded-[2px] bg-[#FDE7E9] text-[#A4262C] underline decoration-[#A4262C]">
                                {expectedChar === ' ' ? '·' : expectedChar}
                              </span>
                            );
                          }
                        } else {
                          charNode = (
                            <span className="text-[#8A8886]">{expectedChar}</span>
                          );
                        }

                        return (
                          <span key={idx} className="relative">
                            {isCursor && isComposerFocused && (
                              <span
                                aria-hidden="true"
                                className="inline-block w-[1.5px] h-[1.15em] -mr-[1.5px] bg-[#0078D4] align-text-bottom animate-pulse"
                              />
                            )}
                            {charNode}
                          </span>
                        );
                      })}
                      {typedText.length === activeMail.replyTemplate.length && isComposerFocused && (
                        <span
                          aria-hidden="true"
                          className="inline-block w-[1.5px] h-[1.15em] bg-[#0078D4] align-text-bottom animate-pulse"
                        />
                      )}
                    </div>

                    {!isComposerFocused && typedText.length === 0 && (
                      <div className="pointer-events-none mt-3 text-[11px] text-[#0078D4]">
                        Click here to start typing reply...
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-[#EDEBE9] bg-[#FAF9F8] px-3.5 py-2">
                    <div className="text-[11px] text-[#605E5C]">
                      {hasMismatchBeforeCursor ? (
                        <span className="font-medium text-[#A4262C]">
                          Backspace to fix highlighted typo before sending.
                        </span>
                      ) : (
                        <span>Auto-sends on final matching character · Ctrl+Enter ready</span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={!isExactMatch}
                      onClick={() =>
                        finalizeMail(
                          activeMail,
                          typedText,
                          totalKeystrokes,
                          typos,
                          startedAtMs
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded bg-[#0078D4] px-3 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#106EBE] disabled:cursor-not-allowed disabled:bg-[#C8C6C4]"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Send (Ctrl+Enter)
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded border border-[#E1DFDD] bg-white p-3.5">
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#107C41]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Your Sent Reply
                  </div>
                  <div className="text-[13px] leading-relaxed text-[#323130] select-text">
                    {activeMail.replyTemplate}
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      <footer className="flex h-6 shrink-0 items-center justify-between border-t border-[#E1DFDD] bg-[#F3F2F1] px-3 text-[11px] text-[#605E5C] tabular-nums">
        {activeMail && activeMail.status === 'pending' ? (
          <span>
            Drafting · {liveWpm} WPM · {liveAccuracy}% Accuracy · {typedText.length} /{' '}
            {activeMail.replyTemplate.length} chars
          </span>
        ) : (
          <span>
            Ready · {pendingMails.length} pending · {sentMails.length} sent
          </span>
        )}
        <span>Connected to WorkHub Mail</span>
      </footer>
    </div>
  );
}
