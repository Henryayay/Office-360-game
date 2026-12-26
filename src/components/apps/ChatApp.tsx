import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BellOff,
  CheckCheck,
  Clock,
  ExternalLink,
  FileSpreadsheet,
  Hash,
  MessageSquare,
  Send,
} from 'lucide-react';
import type { ChatReplyQuality, ChatTask } from '../../domain/types';
import { formatShiftTime } from '../../engine/simulation';
import { useDesktopStore } from '../../store/desktopStore';
import { useGameStore } from '../../store/gameStore';

const AVATAR_TONES = [
  'bg-[#E8EBFA] text-[#4B4D8B]',
  'bg-[#E6F4EA] text-[#107C41]',
  'bg-[#EFF6FC] text-[#0078D4]',
  'bg-[#FFF4CE] text-[#8A5A00]',
  'bg-[#F3E8FD] text-[#6B21A8]',
];

interface CrossAppErrorState {
  message: string;
  kpiDelta?: number;
}

const OUTCOME_BADGE: Record<
  ChatReplyQuality,
  { label: string; className: string }
> = {
  optimal: {
    label: 'Optimal',
    className: 'bg-[#DFF6DD] text-[#107C41]',
  },
  neutral: {
    label: 'Suboptimal',
    className: 'bg-[#FFF4CE] text-[#8A5A00]',
  },
  blunder: {
    label: 'Escalation Blunder',
    className: 'bg-[#FDE7E9] text-[#A4262C]',
  },
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? 'W';
  const second = parts[1]?.[0] ?? '';
  return (first + second).toUpperCase();
}

function getAvatarTone(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % AVATAR_TONES.length;
  }
  return AVATAR_TONES[Math.abs(hash)] ?? AVATAR_TONES[0]!;
}

function deriveTriageOutcomeQuality(chat: ChatTask): ChatReplyQuality | null {
  if (chat.kind !== 'triage' || chat.status !== 'completed' || !chat.resolvedReply) {
    return null;
  }
  const pool = chat.followUp?.triggered ? chat.followUp.replies : chat.replies ?? [];
  const matched = pool.find((opt) => opt.text === chat.resolvedReply);
  if (matched) {
    return matched.quality;
  }
  const fallback = (chat.replies ?? []).find((opt) => opt.text === chat.resolvedReply);
  return fallback?.quality ?? null;
}

export function ChatApp() {
  const sim = useGameStore((s) => s.sim);
  const submitChatTriage = useGameStore((s) => s.submitChatTriage);
  const submitChatCrossApp = useGameStore((s) => s.submitChatCrossApp);
  const triggerTool = useGameStore((s) => s.triggerTool);
  const focusedApp = useDesktopStore((s) => s.focusedApp);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [crossAppDraft, setCrossAppDraft] = useState('');
  const [crossAppError, setCrossAppError] = useState<CrossAppErrorState | null>(null);

  const composerInputRef = useRef<HTMLInputElement | null>(null);

  const allChats = useMemo(() => {
    const chats = sim.tasks.filter((t): t is ChatTask => t.app === 'chat');
    const pending = chats
      .filter((c) => c.status === 'pending')
      .sort((a, b) => a.dueAtMin - b.dueAtMin);
    const completed = chats.filter((c) => c.status === 'completed').reverse();
    const missed = chats.filter((c) => c.status === 'missed').reverse();
    return [...pending, ...completed, ...missed];
  }, [sim.tasks]);

  const pendingChats = useMemo(
    () => allChats.filter((c) => c.status === 'pending'),
    [allChats]
  );

  const activeChat = useMemo(() => {
    if (selectedId) {
      const match = allChats.find((c) => c.id === selectedId);
      if (match) {
        return match;
      }
    }
    return pendingChats[0] ?? allChats[0] ?? null;
  }, [allChats, pendingChats, selectedId]);

  useEffect(() => {
    if (activeChat && activeChat.id !== selectedId) {
      setSelectedId(activeChat.id);
    } else if (!activeChat && selectedId !== null) {
      setSelectedId(null);
    }
  }, [activeChat, selectedId]);

  const activeChatId = activeChat?.id ?? null;

  useEffect(() => {
    setCrossAppDraft('');
    setCrossAppError(null);
  }, [activeChatId]);

  useEffect(() => {
    if (
      focusedApp === 'chat' &&
      activeChat?.status === 'pending' &&
      Boolean(activeChat.expectedValue)
    ) {
      composerInputRef.current?.focus();
    }
  }, [focusedApp, activeChatId, activeChat?.status, activeChat?.expectedValue]);

  const handleOpenSheets = () => {
    useDesktopStore.getState().openApp('sheets');
  };

  const handleSubmitCrossApp = () => {
    if (!activeChat || activeChat.status !== 'pending' || !activeChat.expectedValue) {
      return;
    }
    const trimmed = crossAppDraft.trim();
    if (trimmed.length === 0) {
      return;
    }
    const result = submitChatCrossApp(activeChat.id, trimmed);
    if (!result.accepted) {
      setCrossAppError({
        message:
          result.reason ??
          'Submitted figure does not match Sheets 365 — verify and try again.',
        kpiDelta: result.kpiDelta,
      });
      if (composerInputRef.current) {
        composerInputRef.current.focus();
        composerInputRef.current.select();
      }
      return;
    }
    setCrossAppError(null);
    setCrossAppDraft('');
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSubmitCrossApp();
    }
  };

  const dndTool = sim.tools.dnd;
  const dndActive = dndTool.activeRemainingSec > 0;
  const dndCooling = !dndActive && dndTool.cooldownRemainingSec > 0;
  const dndDisabled = dndTool.charges <= 0 || dndActive || dndCooling;

  const isFollowUpPending = Boolean(
    activeChat && activeChat.status === 'pending' && activeChat.followUp?.triggered
  );
  const activeTriageOptions = activeChat
    ? isFollowUpPending
      ? activeChat.followUp?.replies
      : activeChat.replies
    : undefined;
  const triageOutcomeQuality = activeChat ? deriveTriageOutcomeQuality(activeChat) : null;
  const isOnboardingChat = activeChat?.kind === 'onboarding';

  return (
    <div className="flex h-full flex-col bg-white text-[#242424] select-none font-sans text-[13px]">
      <div className="flex h-10 shrink-0 items-center justify-between bg-[#6264A7] px-3 text-white">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-white/95" />
          <span className="font-semibold tracking-tight">WorkChat</span>
          <span className="rounded bg-white/15 px-1.5 py-0.5 text-[11px] font-normal text-white/95 tabular-nums">
            {pendingChats.length} unread
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 rounded bg-black/15 px-2 py-1 text-[11px] tabular-nums">
            {dndActive ? (
              <>
                <span className="relative inline-flex h-2.5 w-2.5 items-center justify-center rounded-full bg-[#C4314B]">
                  <span className="h-[1.5px] w-1.5 bg-white" />
                </span>
                <span className="font-medium">
                  Do Not Disturb · {Math.ceil(dndTool.activeRemainingSec)}s
                </span>
              </>
            ) : (
              <>
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#13A10E] ring-1 ring-white/40" />
                <span>Available</span>
              </>
            )}
          </div>

          <button
            type="button"
            disabled={dndDisabled}
            onClick={() => triggerTool('dnd')}
            className="inline-flex items-center gap-1.5 rounded border border-white/25 bg-white/12 px-2.5 py-1 text-[11.5px] font-medium text-white transition-colors hover:bg-white/22 disabled:cursor-not-allowed disabled:opacity-45 tabular-nums"
          >
            <BellOff className="h-3.5 w-3.5" />
            <span>
              {dndActive
                ? `DND (${Math.ceil(dndTool.activeRemainingSec)}s)`
                : dndCooling
                  ? `DND (${Math.ceil(dndTool.cooldownRemainingSec)}s)`
                  : `Set DND (${dndTool.charges})`}
            </span>
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside className="flex w-64 shrink-0 flex-col border-r border-[#E1DFDD] bg-[#F5F5F5]">
          <div className="flex h-8 shrink-0 items-center justify-between border-b border-[#E1DFDD] px-3 text-[11px] font-semibold text-[#605E5C]">
            <span>Chat</span>
            <span className="font-normal tabular-nums">{allChats.length} threads</span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#EDEBE9]">
            {allChats.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center px-4 text-center text-[#605E5C]">
                <MessageSquare className="mb-2 h-6 w-6 text-[#C8C6C4]" />
                <div className="text-[12px] font-medium text-[#323130]">No messages yet</div>
                <div className="mt-0.5 text-[11px]">
                  Team pings and data requests will appear here.
                </div>
              </div>
            ) : (
              allChats.map((chat) => {
                const isSelected = activeChat?.id === chat.id;
                const isPending = chat.status === 'pending';
                const minsLeft = chat.dueAtMin - sim.shiftMinutes;
                const isUrgentDue = isPending && minsLeft <= 15;
                const hasPushback = isPending && Boolean(chat.followUp?.triggered);
                const outcome = deriveTriageOutcomeQuality(chat);

                return (
                  <button
                    key={chat.id}
                    type="button"
                    onClick={() => setSelectedId(chat.id)}
                    className={`flex w-full items-start gap-2.5 border-l-[3px] px-3 py-2.5 text-left transition-colors ${
                      isSelected
                        ? 'border-l-[#6264A7] bg-white'
                        : 'border-l-transparent bg-transparent hover:bg-white/70'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-semibold ${getAvatarTone(chat.sender)}`}
                      >
                        {getInitials(chat.sender)}
                      </div>
                      {isPending && (
                        <span
                          aria-label="Unread message"
                          className={`absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[#F5F5F5] ${
                            hasPushback ? 'bg-[#D83B01]' : 'bg-[#0078D4]'
                          }`}
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`truncate text-[12px] ${
                            isPending
                              ? 'font-semibold text-[#242424]'
                              : 'font-medium text-[#424242]'
                          }`}
                        >
                          {chat.sender}
                        </span>
                        <span
                          className={`shrink-0 text-[10px] tabular-nums ${
                            isUrgentDue
                              ? 'font-semibold text-[#A4262C]'
                              : 'text-[#605E5C]'
                          }`}
                        >
                          {isPending
                            ? `Due ${formatShiftTime(chat.dueAtMin)}`
                            : formatShiftTime(chat.createdAtMin)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-[10.5px] text-[#605E5C]">
                          {chat.senderRole}
                        </span>
                        {hasPushback ? (
                          <span className="shrink-0 rounded bg-[#FFF4CE] px-1 py-0 text-[9.5px] font-semibold text-[#8A5A00]">
                            Follow-up
                          </span>
                        ) : outcome ? (
                          <span
                            className={`shrink-0 rounded px-1 py-0 text-[9.5px] font-semibold ${OUTCOME_BADGE[outcome].className}`}
                          >
                            {outcome === 'blunder' ? 'Blunder' : OUTCOME_BADGE[outcome].label}
                          </span>
                        ) : null}
                      </div>
                      <div
                        className={`mt-0.5 line-clamp-1 text-[11.5px] ${
                          isPending ? 'font-medium text-[#323130]' : 'text-[#605E5C]'
                        }`}
                      >
                        {hasPushback && chat.followUp ? chat.followUp.message : chat.message}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col bg-white">
          {!activeChat ? (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-[#605E5C]">
              <MessageSquare className="mb-2 h-8 w-8 text-[#C8C6C4]" />
              <div className="text-[13px] font-semibold text-[#323130]">
                Select a conversation
              </div>
              <div className="mt-1 text-[12px]">
                Incoming teammate questions and cross-app checks appear in the left rail.
              </div>
            </div>
          ) : (
            <>
              <header className="flex h-12 shrink-0 items-center justify-between border-b border-[#E1DFDD] bg-white px-4">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${getAvatarTone(activeChat.sender)}`}
                  >
                    {getInitials(activeChat.sender)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-[13.5px] font-semibold text-[#242424]">
                        {activeChat.sender}
                      </span>
                      {activeChat.channelLabel && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[#E1DFDD] bg-[#F3F2F1] px-1.5 py-0.5 text-[10px] font-medium text-[#424242]">
                          <Hash className="h-2.5 w-2.5 text-[#6264A7]" />
                          {activeChat.channelLabel.replace(/^#/, '')}
                        </span>
                      )}
                      {activeChat.kind === 'cross_app' && (
                        <span className="shrink-0 rounded bg-[#E8EBFA] px-1.5 py-0.5 text-[10px] font-semibold text-[#4B4D8B]">
                          Data Check
                        </span>
                      )}
                    </div>
                    <div className="truncate text-[11px] text-[#605E5C]">
                      {activeChat.senderRole}
                    </div>
                  </div>
                </div>

                <div className="shrink-0 text-[11px] tabular-nums">
                  {activeChat.status === 'pending' ? (
                    <span className="inline-flex items-center gap-1 rounded border border-[#E1DFDD] bg-[#FAF9F8] px-2 py-1 font-medium text-[#323130]">
                      <Clock className="h-3 w-3 text-[#6264A7]" />
                      Due {formatShiftTime(activeChat.dueAtMin)}
                    </span>
                  ) : activeChat.status === 'completed' ? (
                    triageOutcomeQuality ? (
                      <span
                        className={`inline-flex items-center gap-1 rounded px-2 py-1 font-semibold ${OUTCOME_BADGE[triageOutcomeQuality].className}`}
                      >
                        {triageOutcomeQuality === 'blunder' ? (
                          <AlertTriangle className="h-3.5 w-3.5" />
                        ) : (
                          <CheckCheck className="h-3.5 w-3.5" />
                        )}
                        {OUTCOME_BADGE[triageOutcomeQuality].label}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded bg-[#DFF6DD] px-2 py-1 font-medium text-[#107C41]">
                        <CheckCheck className="h-3.5 w-3.5" />
                        Verified
                      </span>
                    )
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded bg-[#FDE7E9] px-2 py-1 font-medium text-[#A4262C]">
                      Missed SLA
                    </span>
                  )}
                </div>
              </header>

              <div className="flex-1 overflow-y-auto bg-[#FAF9F8] p-4 space-y-3">
                <div className="flex items-start gap-2.5 max-w-[88%]">
                  <div
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${getAvatarTone(activeChat.sender)}`}
                  >
                    {getInitials(activeChat.sender)}
                  </div>
                  <div className="rounded-md border border-[#E1DFDD] bg-white px-3.5 py-2.5 shadow-2xs">
                    <div className="mb-1 flex items-center gap-2 text-[11px]">
                      <span className="font-semibold text-[#242424]">
                        {activeChat.sender}
                      </span>
                      <span className="text-[#605E5C] tabular-nums">
                        {formatShiftTime(activeChat.createdAtMin)}
                      </span>
                    </div>
                    <p className="text-[13px] leading-relaxed text-[#242424] select-text">
                      {activeChat.message}
                    </p>
                  </div>
                </div>

                {isFollowUpPending && activeChat.resolvedReply && (
                  <div className="flex justify-end">
                    <div className="max-w-[85%] rounded-md border border-[#D4D8F0] bg-[#E8EBFA] px-3.5 py-2.5 shadow-2xs">
                      <div className="mb-1 flex items-center justify-end gap-1.5 text-[11px] text-[#4B4D8B]">
                        <span className="font-semibold">You</span>
                        <CheckCheck className="h-3.5 w-3.5" />
                      </div>
                      <p className="text-[13px] leading-relaxed text-[#242424] select-text">
                        {activeChat.resolvedReply}
                      </p>
                    </div>
                  </div>
                )}

                {activeChat.followUp?.triggered && (
                  <div className="flex items-start gap-2.5 max-w-[88%]">
                    <div
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${getAvatarTone(activeChat.sender)}`}
                    >
                      {getInitials(activeChat.sender)}
                    </div>
                    <div className="rounded-md border border-[#F2D398] bg-[#FFFDF7] px-3.5 py-2.5 shadow-2xs">
                      <div className="mb-1 flex items-center gap-2 text-[11px]">
                        <span className="font-semibold text-[#242424]">
                          {activeChat.sender}
                        </span>
                        <span className="rounded bg-[#FFF4CE] px-1.5 py-0 text-[10px] font-semibold text-[#8A5A00]">
                          Stakeholder Pushback
                        </span>
                      </div>
                      <p className="text-[13px] leading-relaxed text-[#242424] select-text">
                        {activeChat.followUp.message}
                      </p>
                    </div>
                  </div>
                )}

                {activeChat.status === 'completed' && activeChat.resolvedReply && (
                  <div className="flex justify-end">
                    <div
                      className={`max-w-[85%] rounded-md border px-3.5 py-2.5 shadow-2xs ${
                        triageOutcomeQuality === 'blunder'
                          ? 'border-[#F1C1C9] bg-[#FDF2F3]'
                          : 'border-[#D4D8F0] bg-[#E8EBFA]'
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-end gap-1.5 text-[11px] text-[#4B4D8B]">
                        <span className="font-semibold">You</span>
                        <CheckCheck className="h-3.5 w-3.5" />
                      </div>
                      <p className="text-[13px] leading-relaxed text-[#242424] select-text">
                        {activeChat.resolvedReply}
                      </p>
                    </div>
                  </div>
                )}

                {activeChat.status === 'completed' && activeChat.followUpMessage && (
                  <div className="flex items-start gap-2.5 max-w-[88%]">
                    <div
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${getAvatarTone(activeChat.sender)}`}
                    >
                      {getInitials(activeChat.sender)}
                    </div>
                    <div
                      className={`rounded-md border px-3.5 py-2.5 shadow-2xs ${
                        triageOutcomeQuality === 'blunder'
                          ? 'border-[#F1C1C9] bg-[#FFF8F8]'
                          : 'border-[#E1DFDD] bg-white'
                      }`}
                    >
                      <div className="mb-1 flex items-center gap-2 text-[11px]">
                        <span className="font-semibold text-[#242424]">
                          {activeChat.sender}
                        </span>
                        {triageOutcomeQuality === 'blunder' && (
                          <span className="rounded bg-[#FDE7E9] px-1.5 py-0 text-[10px] font-semibold text-[#A4262C]">
                            Escalated
                          </span>
                        )}
                      </div>
                      <p className="text-[13px] leading-relaxed text-[#242424] select-text">
                        {activeChat.followUpMessage}
                      </p>
                    </div>
                  </div>
                )}

                {activeChat.status === 'missed' && (
                  <div className="rounded border border-[#F1707B]/40 bg-[#FDE7E9] px-3 py-2 text-[12px] text-[#A4262C]">
                    Response window expired at {formatShiftTime(activeChat.dueAtMin)}.
                  </div>
                )}
              </div>

              {activeChat.status === 'pending' && activeTriageOptions && (
                <div className="shrink-0 border-t border-[#E1DFDD] bg-white p-3">
                  <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-[#605E5C]">
                    <span>
                      {isFollowUpPending
                        ? 'Final escalation response'
                        : 'Select response'}
                    </span>
                    <span className="font-normal text-[#605E5C]">
                      Check policy &amp; channel context before sending
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {activeTriageOptions.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => submitChatTriage(activeChat.id, option.id)}
                        className="group flex w-full items-center justify-between gap-3 rounded border border-[#D2D0CE] bg-[#FAF9F8] px-3 py-2 text-left text-[12.5px] text-[#242424] transition-colors hover:border-[#6264A7] hover:bg-[#F5F6FC]"
                      >
                        <span className="leading-snug">{option.text}</span>
                        <span className="shrink-0 text-[11px] font-semibold text-[#6264A7] opacity-80 group-hover:opacity-100">
                          Send
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeChat.status === 'pending' && activeChat.expectedValue && (
                <div className="shrink-0 border-t border-[#E1DFDD] bg-white p-3 space-y-2">
                  {isOnboardingChat &&
                    (activeChat.sourceSheetName || activeChat.sourceMetricLabel) && (
                      <div className="flex items-center justify-between gap-2 rounded border border-[#D4D8F0] bg-[#F5F6FC] px-3 py-1.5 text-[12px]">
                        <div className="flex min-w-0 items-center gap-2">
                          <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-[#107C41]" />
                          <span className="truncate text-[#323130]">
                            Source:{' '}
                            <strong className="font-semibold text-[#242424]">
                              {activeChat.sourceSheetName}
                            </strong>
                            {activeChat.sourceMetricLabel && (
                              <span className="text-[#605E5C]">
                                {' '}
                                · {activeChat.sourceMetricLabel}
                              </span>
                            )}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleOpenSheets}
                          className="inline-flex shrink-0 items-center gap-1 rounded border border-[#107C41]/30 bg-white px-2 py-1 text-[11px] font-semibold text-[#107C41] transition-colors hover:bg-[#E6F4EA]"
                        >
                          <span>Open Sheets</span>
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      </div>
                    )}

                  {crossAppError && (
                    <div className="flex items-center justify-between gap-2 rounded border border-[#F1C1C9] bg-[#FDE7E9] px-2.5 py-1.5 text-[11.5px] font-medium text-[#A4262C]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>{crossAppError.message}</span>
                      </div>
                      {typeof crossAppError.kpiDelta === 'number' && crossAppError.kpiDelta < 0 && (
                        <span className="shrink-0 rounded bg-[#A4262C] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-white tabular-nums">
                          {crossAppError.kpiDelta} KPI
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[11px] text-[#605E5C]">
                    <span>
                      Verify in Sheets 365 (<kbd className="rounded border border-[#D2D0CE] bg-[#FAF9F8] px-1 font-mono text-[10px]">Ctrl+2</kbd>) before replying
                    </span>
                    {(activeChat.wrongAttempts ?? 0) > 0 && (
                      <span className="font-medium text-[#A4262C] tabular-nums">
                        {activeChat.wrongAttempts}{' '}
                        {activeChat.wrongAttempts === 1 ? 'wrong attempt' : 'wrong attempts'}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      ref={composerInputRef}
                      type="text"
                      value={crossAppDraft}
                      onChange={(e) => {
                        setCrossAppDraft(e.target.value);
                        if (crossAppError) {
                          setCrossAppError(null);
                        }
                      }}
                      onKeyDown={handleComposerKeyDown}
                      placeholder="Type or paste verified figure..."
                      aria-label="Reply with verified value"
                      className="h-9 flex-1 rounded border border-[#C8C6C4] bg-white px-3 text-[13px] text-[#242424] outline-none transition-colors focus:border-[#6264A7] tabular-nums"
                    />
                    <button
                      type="button"
                      disabled={crossAppDraft.trim().length === 0}
                      onClick={handleSubmitCrossApp}
                      className="inline-flex h-9 items-center gap-1.5 rounded bg-[#6264A7] px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#4B4D8B] disabled:cursor-not-allowed disabled:bg-[#C8C6C4]"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Send
                    </button>
                  </div>
                </div>
              )}

              {activeChat.status !== 'pending' && pendingChats.length > 0 && (
                <div className="flex shrink-0 items-center justify-between border-t border-[#E1DFDD] bg-white px-4 py-2.5 text-[12px]">
                  <span className="text-[#605E5C]">
                    {pendingChats.length}{' '}
                    {pendingChats.length === 1 ? 'pending chat' : 'pending chats'} waiting
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedId(pendingChats[0]!.id)}
                    className="rounded bg-[#6264A7] px-3 py-1 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#4B4D8B]"
                  >
                    Open next pending
                  </button>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
