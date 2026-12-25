import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  GripVertical,
  Users,
} from 'lucide-react';
import { CALENDAR_TOTAL_SLOTS, type CalendarTask } from '../../domain/types';
import {
  formatShiftTime,
  formatSlotTime,
  validateCalendarPlacement,
} from '../../engine/simulation';
import { useGameStore } from '../../store/gameStore';

const ROW_HEIGHT_PX = 30;
const SLOT_INDICES = Array.from({ length: CALENDAR_TOTAL_SLOTS }, (_, i) => i);

export function CalendarApp() {
  const sim = useGameStore((s) => s.sim);
  const submitCalendarPlacement = useGameStore((s) => s.submitCalendarPlacement);

  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [hoverSlot, setHoverSlot] = useState<number | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const calendarTasks = useMemo(
    () => sim.tasks.filter((t): t is CalendarTask => t.app === 'calendar'),
    [sim.tasks]
  );

  const pendingInvites = useMemo(
    () =>
      calendarTasks
        .filter((t) => t.status === 'pending')
        .sort((a, b) => a.dueAtMin - b.dueAtMin),
    [calendarTasks]
  );

  const scheduledInvites = useMemo(
    () => [...calendarTasks.filter((t) => t.status === 'completed')].reverse(),
    [calendarTasks]
  );

  const selectedTask = useMemo(() => {
    const activeId = draggingTaskId ?? selectedTaskId;
    if (activeId) {
      const match = pendingInvites.find((t) => t.id === activeId);
      if (match) {
        return match;
      }
    }
    return pendingInvites[0] ?? null;
  }, [draggingTaskId, selectedTaskId, pendingInvites]);

  useEffect(() => {
    if (selectedTask && selectedTask.id !== selectedTaskId && !draggingTaskId) {
      setSelectedTaskId(selectedTask.id);
    } else if (!selectedTask && selectedTaskId !== null) {
      setSelectedTaskId(null);
    }
  }, [selectedTask, selectedTaskId, draggingTaskId]);

  useEffect(() => {
    setFeedbackError(null);
    setHoverSlot(null);
  }, [selectedTask?.id]);

  const hoverValidation = useMemo(() => {
    if (!selectedTask || hoverSlot === null) {
      return null;
    }
    return validateCalendarPlacement(sim.calendarEvents, selectedTask, hoverSlot);
  }, [sim.calendarEvents, selectedTask, hoverSlot]);

  const handlePlaceAtSlot = (slot: number, explicitTaskId?: string) => {
    const target = explicitTaskId
      ? pendingInvites.find((t) => t.id === explicitTaskId) ?? selectedTask
      : selectedTask;
    if (!target) {
      return;
    }

    const result = submitCalendarPlacement(target.id, slot);
    if (!result.accepted) {
      setFeedbackError(result.reason ?? 'Cannot schedule in that time slot.');
      return;
    }

    setFeedbackError(null);
    setHoverSlot(null);
    setDraggingTaskId(null);

    const nextPending = result.state.tasks
      .filter((t): t is CalendarTask => t.app === 'calendar' && t.status === 'pending')
      .sort((a, b) => a.dueAtMin - b.dueAtMin)[0];
    setSelectedTaskId(nextPending?.id ?? null);
  };

  return (
    <div className="flex h-full flex-col bg-white text-[#201F1E] select-none font-sans text-[13px]">
      <div className="flex h-10 shrink-0 items-center justify-between bg-[#038387] px-3 text-white">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-white/95" />
          <span className="font-semibold tracking-tight">Calendar · Today</span>
          <span className="ml-1 rounded bg-white/15 px-1.5 py-0.5 text-[11px] font-normal text-white/95">
            9:00 AM – 5:00 PM
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-white/90 tabular-nums">
          <span>{pendingInvites.length} requests</span>
          <span className="text-white/40">|</span>
          <span>{formatShiftTime(sim.shiftMinutes)}</span>
        </div>
      </div>

      <div className="flex h-8 shrink-0 items-center justify-between border-b border-[#E1DFDD] bg-[#F3F2F1] px-3 text-[11.5px] text-[#323130]">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-[#201F1E]">Day View · Shift Schedule</span>
          <span className="text-[#605E5C]">Workday 9:00 AM – 5:00 PM (30m slots)</span>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-[#605E5C]">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-xs border-l-2 border-[#0078D4] bg-[#EFF6FC]" />
            Fixed
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-xs border-l-2 border-[#038387] bg-[#E6F4F4]" />
            Scheduled
          </span>
          <span className="inline-flex items-center gap-1">
            <span
              className="inline-block h-2.5 w-2.5 rounded-xs border border-[#D2D0CE]"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(-45deg, #F3F2F1, #F3F2F1 2px, #D2D0CE 2px, #D2D0CE 4px)',
              }}
            />
            Attendee busy
          </span>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside className="flex w-72 shrink-0 flex-col border-r border-[#E1DFDD] bg-[#FAF9F8]">
          <div className="flex h-8 shrink-0 items-center justify-between border-b border-[#EDEBE9] px-3 text-[11px] font-semibold text-[#605E5C]">
            <span>Scheduling Requests</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10.5px] tabular-nums ${
                pendingInvites.length > 0
                  ? 'bg-[#038387] font-semibold text-white'
                  : 'text-[#605E5C]'
              }`}
            >
              {pendingInvites.length}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
            {pendingInvites.length === 0 ? (
              <div className="rounded border border-[#E1DFDD] bg-white px-3 py-5 text-center text-[#605E5C]">
                <CheckCircle2 className="mx-auto mb-1.5 h-5 w-5 text-[#107C41]" />
                <div className="text-[12px] font-medium text-[#323130]">
                  No pending invites
                </div>
                <div className="mt-0.5 text-[11px]">
                  All scheduling requests are placed.
                </div>
              </div>
            ) : (
              pendingInvites.map((invite) => {
                const isSelected = selectedTask?.id === invite.id;
                const minsLeft = invite.dueAtMin - sim.shiftMinutes;
                const isUrgentDue = minsLeft <= 20;

                return (
                  <div
                    key={invite.id}
                    draggable
                    onClick={() => setSelectedTaskId(invite.id)}
                    onDragStart={(e) => {
                      setDraggingTaskId(invite.id);
                      setSelectedTaskId(invite.id);
                      e.dataTransfer.setData('text/plain', invite.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragEnd={() => {
                      setDraggingTaskId(null);
                      setHoverSlot(null);
                    }}
                    className={`cursor-grab rounded border p-2.5 transition-colors active:cursor-grabbing ${
                      isSelected
                        ? 'border-[#038387] border-l-[3px] bg-[#F0F9F9] shadow-2xs'
                        : 'border-[#E1DFDD] bg-white hover:border-[#C8C6C4]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="flex min-w-0 items-center gap-1">
                        <GripVertical className="h-3.5 w-3.5 shrink-0 text-[#A19F9D]" />
                        <span className="truncate text-[12.5px] font-semibold text-[#201F1E]">
                          {invite.title}
                        </span>
                      </div>
                      <span className="shrink-0 rounded bg-[#E6F4F4] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#038387] tabular-nums">
                        {invite.durationSlots * 30}m
                      </span>
                    </div>

                    <div className="mt-1 flex items-center justify-between text-[11px] text-[#605E5C]">
                      <span className="inline-flex items-center gap-1 truncate">
                        <Users className="h-3 w-3 shrink-0" />
                        {invite.organizer}
                      </span>
                      <span
                        className={`inline-flex shrink-0 items-center gap-0.5 tabular-nums ${
                          isUrgentDue ? 'font-semibold text-[#A4262C]' : ''
                        }`}
                      >
                        <Clock className="h-3 w-3" />
                        Due {formatShiftTime(invite.dueAtMin)}
                      </span>
                    </div>

                    <div className="mt-1.5 rounded bg-[#F3F2F1] px-2 py-1 text-[11px] text-[#323130]">
                      {invite.constraintText}
                    </div>
                  </div>
                );
              })
            )}

            {scheduledInvites.length > 0 && (
              <div className="pt-2">
                <div className="mb-1.5 px-1 text-[10.5px] font-semibold tracking-wider text-[#605E5C] uppercase">
                  Scheduled ({scheduledInvites.length})
                </div>
                <div className="space-y-1">
                  {scheduledInvites.map((invite) => (
                    <div
                      key={invite.id}
                      className="flex items-center justify-between gap-2 rounded border border-[#EDEBE9] bg-white px-2.5 py-1.5 text-[11.5px]"
                    >
                      <div className="flex min-w-0 items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#038387]" />
                        <span className="truncate font-medium text-[#323130]">
                          {invite.title}
                        </span>
                      </div>
                      <span className="shrink-0 text-[10.5px] text-[#605E5C] tabular-nums">
                        {invite.scheduledStartSlot !== undefined
                          ? formatSlotTime(invite.scheduledStartSlot)
                          : 'Placed'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col bg-white">
          {feedbackError ? (
            <div className="flex shrink-0 items-center gap-2 border-b border-[#F1707B]/50 bg-[#FDE7E9] px-3 py-1.5 text-[12px] text-[#A4262C]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span className="font-medium">{feedbackError}</span>
            </div>
          ) : selectedTask ? (
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[#D6ECEC] bg-[#F0F9F9] px-3 py-1.5 text-[11.5px] text-[#113D3F]">
              <span className="min-w-0">
                Placing <strong className="font-semibold">{selectedTask.title}</strong> (
                {selectedTask.durationSlots * 30}m) · Window{' '}
                <strong className="whitespace-nowrap tabular-nums">
                  {formatSlotTime(selectedTask.earliestSlot)} –{' '}
                  {formatSlotTime(selectedTask.latestSlot)}
                </strong>
              </span>
              <span className="shrink-0 text-[11px] text-[#038387]">
                Click or drop on an open slot
              </span>
            </div>
          ) : (
            <div className="flex shrink-0 items-center border-b border-[#EDEBE9] bg-[#FAF9F8] px-3 py-1.5 text-[11.5px] text-[#605E5C]">
              Your daily calendar is up to date.
            </div>
          )}

          <div className="flex-1 overflow-y-auto px-3 py-3">
            <div className="flex">
              <div
                className="relative w-[72px] shrink-0 pr-2 text-right tabular-nums"
                style={{ height: CALENDAR_TOTAL_SLOTS * ROW_HEIGHT_PX }}
              >
                {SLOT_INDICES.map((slot) => (
                  <div
                    key={slot}
                    style={{ top: slot * ROW_HEIGHT_PX }}
                    className={`absolute right-2 -translate-y-1/2 text-[10.5px] leading-none ${
                      slot % 2 === 0 ? 'font-medium text-[#323130]' : 'text-[#8A8886]'
                    }`}
                  >
                    {formatSlotTime(slot)}
                  </div>
                ))}
                <div
                  style={{ top: CALENDAR_TOTAL_SLOTS * ROW_HEIGHT_PX }}
                  className="absolute right-2 -translate-y-1/2 text-[10.5px] leading-none font-medium text-[#323130]"
                >
                  5:00 PM
                </div>
              </div>

              <div
                className="relative flex-1 rounded-xs border border-[#E1DFDD]"
                style={{ height: CALENDAR_TOTAL_SLOTS * ROW_HEIGHT_PX }}
                onMouseLeave={() => setHoverSlot(null)}
              >
                {SLOT_INDICES.map((slot) => {
                  const outsideWindow =
                    selectedTask !== null &&
                    (slot < selectedTask.earliestSlot || slot >= selectedTask.latestSlot);
                  const isAttendeeBusy =
                    selectedTask !== null &&
                    selectedTask.attendeeBusySlots.includes(slot);

                  return (
                    <div
                      key={slot}
                      style={{
                        height: ROW_HEIGHT_PX,
                        backgroundImage: isAttendeeBusy
                          ? 'repeating-linear-gradient(-45deg, #F3F2F1, #F3F2F1 4px, #E1DFDD 4px, #E1DFDD 8px)'
                          : undefined,
                      }}
                      onMouseEnter={() => {
                        if (selectedTask) {
                          setHoverSlot(slot);
                        }
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        setHoverSlot(slot);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const droppedId = e.dataTransfer.getData('text/plain') || undefined;
                        handlePlaceAtSlot(slot, droppedId);
                      }}
                      onClick={() => handlePlaceAtSlot(slot)}
                      className={`relative flex items-center justify-end px-2 transition-colors ${
                        slot % 2 === 0
                          ? 'border-b border-dashed border-[#EDEBE9]'
                          : 'border-b border-[#E1DFDD]'
                      } ${slot === CALENDAR_TOTAL_SLOTS - 1 ? 'border-b-0' : ''} ${
                        selectedTask ? 'cursor-pointer' : ''
                      } ${outsideWindow && !isAttendeeBusy ? 'bg-[#F3F2F1]/85' : 'bg-white'}`}
                    >
                      {isAttendeeBusy && (
                        <span className="pointer-events-none rounded bg-white/85 px-1.5 py-0.5 text-[10px] font-medium text-[#605E5C]">
                          Attendee busy
                        </span>
                      )}
                    </div>
                  );
                })}

                {sim.calendarEvents.map((evt) => {
                  const topPx = evt.startSlot * ROW_HEIGHT_PX + 1;
                  const heightPx = evt.durationSlots * ROW_HEIGHT_PX - 2;
                  const isFixed = evt.category === 'fixed';

                  return (
                    <div
                      key={evt.id}
                      style={{ top: topPx, height: heightPx }}
                      className={`pointer-events-none absolute right-1 left-1 z-10 flex flex-col justify-center overflow-hidden rounded-xs border-l-[3px] px-2 shadow-2xs ${
                        isFixed
                          ? 'border-[#0078D4] bg-[#EFF6FC] text-[#201F1E]'
                          : 'border-[#038387] bg-[#E6F4F4] text-[#113D3F]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11.5px] leading-tight">
                        <span className="truncate font-semibold">{evt.title}</span>
                        <span className="shrink-0 text-[10px] text-[#605E5C] tabular-nums">
                          {formatSlotTime(evt.startSlot)} –{' '}
                          {formatSlotTime(evt.startSlot + evt.durationSlots)}
                        </span>
                      </div>
                      {evt.durationSlots >= 2 && (
                        <div className="truncate text-[10.5px] text-[#605E5C]">
                          {evt.organizer}
                        </div>
                      )}
                    </div>
                  );
                })}

                {selectedTask && hoverSlot !== null && hoverValidation && (
                  <div
                    style={{
                      top: hoverSlot * ROW_HEIGHT_PX + 1,
                      height:
                        Math.min(
                          selectedTask.durationSlots,
                          CALENDAR_TOTAL_SLOTS - hoverSlot
                        ) *
                          ROW_HEIGHT_PX -
                        2,
                    }}
                    className={`pointer-events-none absolute right-1 left-1 z-20 flex flex-col justify-center overflow-hidden rounded-xs border-2 border-dashed px-2 ${
                      hoverValidation.valid
                        ? 'border-[#107C41] bg-[#DFF6DD]/90 text-[#0B5A2E]'
                        : 'border-[#A4262C] bg-[#FDE7E9]/92 text-[#A4262C]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold leading-tight">
                      <span className="truncate">
                        {hoverValidation.valid
                          ? `${selectedTask.title} · Click or drop to schedule`
                          : hoverValidation.reason ?? 'Unavailable slot'}
                      </span>
                      {hoverValidation.valid && (
                        <span className="shrink-0 text-[10px] tabular-nums">
                          {formatSlotTime(hoverSlot)} –{' '}
                          {formatSlotTime(hoverSlot + selectedTask.durationSlots)}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
