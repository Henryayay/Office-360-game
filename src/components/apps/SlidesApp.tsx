import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  AlertCircle,
  AlignHorizontalJustifyCenter,
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  Move,
  Presentation,
  SpellCheck2,
  X,
} from 'lucide-react';
import {
  SLIDE_CANVAS_HEIGHT,
  SLIDE_CANVAS_WIDTH,
  SLIDE_SNAP_TOLERANCE_PX,
  type SlideChartVisual,
  type SlideElement,
  type SlideIssueKind,
  type SlideTask,
} from '../../domain/types';
import { formatShiftTime } from '../../engine/simulation';
import { useGameStore } from '../../store/gameStore';

interface DragSession {
  taskId: string;
  elementId: string;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  originX: number;
  originY: number;
  currentX: number;
  currentY: number;
  snappedX: boolean;
  snappedY: boolean;
}

interface RibbonFeedback {
  taskId: string;
  tone: 'success' | 'error';
  message: string;
}

interface TypoSegments {
  before: string;
  match: string;
  after: string;
}

const ISSUE_MODE_META: Record<
  SlideIssueKind,
  { label: string; tab: 'Arrange' | 'Insert' | 'Review'; badgeClass: string }
> = {
  align_element: {
    label: 'Smart-Guide Align',
    tab: 'Arrange',
    badgeClass: 'bg-[#FCECE8] text-[#9A341C] border-[#F0C6BA]',
  },
  insert_chart: {
    label: 'Insert Chart',
    tab: 'Insert',
    badgeClass: 'bg-[#E8F3FC] text-[#005A9E] border-[#B8D9F4]',
  },
  fix_typo: {
    label: 'Spellcheck Fix',
    tab: 'Review',
    badgeClass: 'bg-[#FDE7E9] text-[#A4262C] border-[#F1C1C9]',
  },
};

const RIBBON_TABS = ['Home', 'Insert', 'Arrange', 'Review'] as const;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function countRemainingIssues(slide: SlideTask): number {
  let count = 0;
  for (const el of slide.elements) {
    if (el.interactive && !el.resolved) {
      count += 1;
    }
  }
  return count;
}

function splitAroundTypo(text: string, typoWord: string | undefined): TypoSegments | null {
  if (!typoWord) {
    return null;
  }
  const index = text.indexOf(typoWord);
  if (index === -1) {
    return null;
  }
  return {
    before: text.slice(0, index),
    match: text.slice(index, index + typoWord.length),
    after: text.slice(index + typoWord.length),
  };
}

function elementKey(taskId: string, elementId: string): string {
  return `${taskId}:${elementId}`;
}

function toPctX(px: number): string {
  return `${(px / SLIDE_CANVAS_WIDTH) * 100}%`;
}

function toPctY(px: number): string {
  return `${(px / SLIDE_CANVAS_HEIGHT) * 100}%`;
}

function SlideChartSvg({
  visual,
  accentColor,
  compact = false,
}: {
  visual: SlideChartVisual;
  accentColor?: string;
  compact?: boolean;
}) {
  const hero = accentColor ?? '#B7472A';
  const gradientId = useId();

  if (visual === 'bar_growth') {
    return (
      <svg
        viewBox="0 0 240 104"
        className="h-full w-full"
        role="img"
        aria-label="Quarterly growth bar chart"
      >
        <line x1="20" y1="20" x2="224" y2="20" stroke="#EDEBE9" strokeWidth="1" />
        <line x1="20" y1="44" x2="224" y2="44" stroke="#EDEBE9" strokeWidth="1" />
        <line x1="20" y1="68" x2="224" y2="68" stroke="#EDEBE9" strokeWidth="1" />
        <line x1="20" y1="88" x2="224" y2="88" stroke="#D2D0CE" strokeWidth="1.2" />
        <rect x="34" y="60" width="28" height="28" rx="2" fill="#C7E0F4" />
        <rect x="82" y="48" width="28" height="40" rx="2" fill="#71AFE5" />
        <rect x="130" y="34" width="28" height="54" rx="2" fill="#2B88D8" />
        <rect x="178" y="18" width="28" height="70" rx="2" fill={hero} />
        <path
          d="M 48 52 L 96 40 L 144 27 L 192 12"
          fill="none"
          stroke="#107C41"
          strokeWidth="1.8"
          strokeDasharray="3 2"
        />
        <circle cx="192" cy="12" r="2.8" fill="#107C41" />
        {!compact && (
          <>
            <text x="48" y="99" textAnchor="middle" fontSize="8" fill="#605E5C">
              Q1
            </text>
            <text x="96" y="99" textAnchor="middle" fontSize="8" fill="#605E5C">
              Q2
            </text>
            <text x="144" y="99" textAnchor="middle" fontSize="8" fill="#605E5C">
              Q3
            </text>
            <text x="192" y="99" textAnchor="middle" fontSize="8" fontWeight="600" fill="#323130">
              Q4
            </text>
            <text x="192" y="10" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#107C41">
              +66%
            </text>
          </>
        )}
      </svg>
    );
  }

  if (visual === 'line_margin') {
    return (
      <svg
        viewBox="0 0 240 104"
        className="h-full w-full"
        role="img"
        aria-label="Gross margin trend line chart"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#107C41" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#107C41" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <line x1="20" y1="22" x2="224" y2="22" stroke="#EDEBE9" strokeWidth="1" />
        <line x1="20" y1="45" x2="224" y2="45" stroke="#EDEBE9" strokeWidth="1" />
        <line x1="20" y1="68" x2="224" y2="68" stroke="#EDEBE9" strokeWidth="1" />
        <line x1="20" y1="88" x2="224" y2="88" stroke="#D2D0CE" strokeWidth="1.2" />
        <line
          x1="20"
          y1="20"
          x2="224"
          y2="20"
          stroke="#038387"
          strokeWidth="1"
          strokeDasharray="4 3"
        />
        <path
          d="M 34 68 L 92 54 L 150 38 L 208 24 L 208 88 L 34 88 Z"
          fill={`url(#${gradientId})`}
        />
        <polyline
          points="34,68 92,54 150,38 208,24"
          fill="none"
          stroke="#107C41"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="34" cy="68" r="3.5" fill="#FFFFFF" stroke="#107C41" strokeWidth="2" />
        <circle cx="92" cy="54" r="3.5" fill="#FFFFFF" stroke="#107C41" strokeWidth="2" />
        <circle cx="150" cy="38" r="3.5" fill="#FFFFFF" stroke="#107C41" strokeWidth="2" />
        <circle cx="208" cy="24" r="4" fill="#107C41" stroke="#FFFFFF" strokeWidth="1.5" />
        {!compact && (
          <>
            <text x="34" y="99" textAnchor="middle" fontSize="8" fill="#605E5C">
              Q1
            </text>
            <text x="92" y="99" textAnchor="middle" fontSize="8" fill="#605E5C">
              Q2
            </text>
            <text x="150" y="99" textAnchor="middle" fontSize="8" fill="#605E5C">
              Q3
            </text>
            <text x="208" y="99" textAnchor="middle" fontSize="8" fontWeight="600" fill="#323130">
              Q4
            </text>
            <text x="208" y="15" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#107C41">
              78.4%
            </text>
          </>
        )}
      </svg>
    );
  }

  if (visual === 'pie_mix') {
    const r = 30;
    const c = 2 * Math.PI * r;
    const seg1 = c * 0.58;
    const seg2 = c * 0.29;
    const seg3 = c * 0.13;

    return (
      <svg
        viewBox="0 0 240 104"
        className="h-full w-full"
        role="img"
        aria-label="Segment revenue mix donut chart"
      >
        <g transform="translate(68 52) rotate(-90)">
          <circle
            r={r}
            cx="0"
            cy="0"
            fill="transparent"
            stroke="#0078D4"
            strokeWidth="15"
            strokeDasharray={`${seg1} ${c}`}
            strokeDashoffset="0"
          />
          <circle
            r={r}
            cx="0"
            cy="0"
            fill="transparent"
            stroke="#6264A7"
            strokeWidth="15"
            strokeDasharray={`${seg2} ${c}`}
            strokeDashoffset={-seg1}
          />
          <circle
            r={r}
            cx="0"
            cy="0"
            fill="transparent"
            stroke="#038387"
            strokeWidth="15"
            strokeDasharray={`${seg3} ${c}`}
            strokeDashoffset={-(seg1 + seg2)}
          />
        </g>
        <text x="68" y="55" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#201F1E">
          100%
        </text>
        <rect x="122" y="25" width="8" height="8" rx="1.5" fill="#0078D4" />
        <text x="135" y="32" fontSize="8.5" fontWeight="600" fill="#323130">
          Enterprise 58%
        </text>
        <rect x="122" y="48" width="8" height="8" rx="1.5" fill="#6264A7" />
        <text x="135" y="55" fontSize="8.5" fontWeight="600" fill="#323130">
          Mid-Mkt 29%
        </text>
        <rect x="122" y="71" width="8" height="8" rx="1.5" fill="#038387" />
        <text x="135" y="78" fontSize="8.5" fontWeight="600" fill="#323130">
          SMB 13%
        </text>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 240 104"
      className="h-full w-full"
      role="img"
      aria-label="Infrastructure cost reduction bar chart"
    >
      <line x1="20" y1="20" x2="224" y2="20" stroke="#EDEBE9" strokeWidth="1" />
      <line x1="20" y1="44" x2="224" y2="44" stroke="#EDEBE9" strokeWidth="1" />
      <line x1="20" y1="68" x2="224" y2="68" stroke="#EDEBE9" strokeWidth="1" />
      <line x1="20" y1="88" x2="224" y2="88" stroke="#D2D0CE" strokeWidth="1.2" />
      <rect x="34" y="20" width="28" height="68" rx="2" fill="#A19F9D" />
      <rect x="82" y="30" width="28" height="58" rx="2" fill="#8A8886" />
      <rect x="130" y="42" width="28" height="46" rx="2" fill="#038387" />
      <rect x="178" y="52" width="28" height="36" rx="2" fill="#107C41" />
      <path
        d="M 48 16 L 192 44"
        fill="none"
        stroke="#107C41"
        strokeWidth="1.6"
        strokeDasharray="3 2"
      />
      {!compact && (
        <>
          <text x="48" y="99" textAnchor="middle" fontSize="8" fill="#605E5C">
            Q1
          </text>
          <text x="96" y="99" textAnchor="middle" fontSize="8" fill="#605E5C">
            Q2
          </text>
          <text x="144" y="99" textAnchor="middle" fontSize="8" fill="#605E5C">
            Q3
          </text>
          <text x="192" y="99" textAnchor="middle" fontSize="8" fontWeight="600" fill="#323130">
            Q4
          </text>
          <text x="192" y="48" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#107C41">
            -24%
          </text>
        </>
      )}
    </svg>
  );
}

export function SlidesApp() {
  const sim = useGameStore((s) => s.sim);
  const submitSlideFix = useGameStore((s) => s.submitSlideFix);

  const [selectedSlideId, setSelectedSlideId] = useState<string | null>(null);
  const [dragSession, setDragSession] = useState<DragSession | null>(null);
  const [droppedOffsets, setDroppedOffsets] = useState<Record<string, { x: number; y: number }>>(
    {}
  );
  const [ribbonFeedback, setRibbonFeedback] = useState<RibbonFeedback | null>(null);
  const [chartError, setChartError] = useState<string | null>(null);
  const [chartPanelPulse, setChartPanelPulse] = useState(false);
  const [spellPopoverOpen, setSpellPopoverOpen] = useState(true);
  const [typoDraft, setTypoDraft] = useState('');
  const [typoError, setTypoError] = useState<string | null>(null);
  const [stageBounds, setStageBounds] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const prevPendingCountRef = useRef<number>(0);
  const pulseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
    };
  }, []);

  const allSlides = useMemo(() => {
    const slides = sim.tasks.filter((t): t is SlideTask => t.app === 'slides');
    const pending = slides
      .filter((s) => s.status === 'pending')
      .sort((a, b) => (a.dueAtMin !== b.dueAtMin ? a.dueAtMin - b.dueAtMin : a.createdAtMin - b.createdAtMin));
    const completed = slides.filter((s) => s.status === 'completed').reverse();
    const missed = slides.filter((s) => s.status === 'missed').reverse();
    return [...pending, ...completed, ...missed];
  }, [sim.tasks]);

  const pendingSlides = useMemo(
    () => allSlides.filter((s) => s.status === 'pending'),
    [allSlides]
  );

  const activeSlide = useMemo(() => {
    if (selectedSlideId) {
      const found = allSlides.find((s) => s.id === selectedSlideId);
      if (found) {
        return found;
      }
    }
    return pendingSlides[0] ?? allSlides[0] ?? null;
  }, [allSlides, pendingSlides, selectedSlideId]);

  useEffect(() => {
    const currentPendingCount = pendingSlides.length;
    if (prevPendingCountRef.current === 0 && currentPendingCount > 0 && pendingSlides[0]) {
      setSelectedSlideId(pendingSlides[0].id);
    } else if (activeSlide && activeSlide.id !== selectedSlideId) {
      setSelectedSlideId(activeSlide.id);
    } else if (!activeSlide && selectedSlideId !== null) {
      setSelectedSlideId(null);
    }
    prevPendingCountRef.current = currentPendingCount;
  }, [activeSlide, pendingSlides, selectedSlideId]);

  useEffect(() => {
    setDragSession(null);
    setChartError(null);
    setTypoDraft('');
    setTypoError(null);
    setSpellPopoverOpen(true);
  }, [activeSlide?.id]);

  useEffect(() => {
    const node = stageRef.current;
    if (!node) {
      return;
    }
    const updateBounds = () => {
      setStageBounds({
        width: node.clientWidth,
        height: node.clientHeight,
      });
    };
    updateBounds();
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(updateBounds);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const activeChartSlot = useMemo(() => {
    if (!activeSlide || activeSlide.status !== 'pending') {
      return null;
    }
    return (
      activeSlide.elements.find(
        (el) => el.interactive && !el.resolved && el.issueKind === 'insert_chart'
      ) ?? null
    );
  }, [activeSlide]);

  const activeTypoElement = useMemo(() => {
    if (!activeSlide || activeSlide.status !== 'pending') {
      return null;
    }
    return (
      activeSlide.elements.find(
        (el) => el.interactive && !el.resolved && el.issueKind === 'fix_typo'
      ) ?? null
    );
  }, [activeSlide]);

  const remainingIssues = activeSlide ? countRemainingIssues(activeSlide) : 0;
  const activeIssueMeta = activeSlide ? ISSUE_MODE_META[activeSlide.issueKind] : null;
  const activeFeedback =
    activeSlide && ribbonFeedback?.taskId === activeSlide.id ? ribbonFeedback : null;

  const nextPendingSlide = useMemo(() => {
    if (!activeSlide) {
      return pendingSlides[0] ?? null;
    }
    return pendingSlides.find((s) => s.id !== activeSlide.id) ?? null;
  }, [activeSlide, pendingSlides]);

  const canvasDimensions = useMemo(() => {
    const padX = 28;
    const padY = 24;
    const availW = Math.max(240, stageBounds.width - padX);
    const availH = Math.max(135, stageBounds.height - padY);
    if (stageBounds.width <= 0 || stageBounds.height <= 0) {
      return null;
    }
    const widthByHeight = (availH * SLIDE_CANVAS_WIDTH) / SLIDE_CANVAS_HEIGHT;
    const width = Math.floor(Math.min(availW, widthByHeight, 760));
    const height = Math.floor((width * SLIDE_CANVAS_HEIGHT) / SLIDE_CANVAS_WIDTH);
    return { width, height };
  }, [stageBounds.height, stageBounds.width]);

  const computeSnappedPosition = (
    el: SlideElement,
    originX: number,
    originY: number,
    deltaClientX: number,
    deltaClientY: number
  ) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const scaleX = rect && rect.width > 0 ? SLIDE_CANVAS_WIDTH / rect.width : 1;
    const scaleY = rect && rect.height > 0 ? SLIDE_CANVAS_HEIGHT / rect.height : 1;
    const rawX = clamp(originX + deltaClientX * scaleX, 0, SLIDE_CANVAS_WIDTH - el.width);
    const rawY = clamp(originY + deltaClientY * scaleY, 0, SLIDE_CANVAS_HEIGHT - el.height);
    const snappedX =
      typeof el.targetX === 'number' && Math.abs(rawX - el.targetX) <= SLIDE_SNAP_TOLERANCE_PX;
    const snappedY =
      typeof el.targetY === 'number' && Math.abs(rawY - el.targetY) <= SLIDE_SNAP_TOLERANCE_PX;
    return {
      x: snappedX && typeof el.targetX === 'number' ? el.targetX : Math.round(rawX),
      y: snappedY && typeof el.targetY === 'number' ? el.targetY : Math.round(rawY),
      snappedX,
      snappedY,
    };
  };

  const handleElementPointerDown = (
    e: ReactPointerEvent<HTMLDivElement>,
    el: SlideElement
  ) => {
    if (
      !activeSlide ||
      activeSlide.status !== 'pending' ||
      !el.interactive ||
      el.resolved ||
      el.issueKind !== 'align_element' ||
      e.button !== 0
    ) {
      return;
    }
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const key = elementKey(activeSlide.id, el.id);
    const dropped = droppedOffsets[key];
    const originX = dropped ? dropped.x : el.x;
    const originY = dropped ? dropped.y : el.y;
    const initial = computeSnappedPosition(el, originX, originY, 0, 0);
    setDragSession({
      taskId: activeSlide.id,
      elementId: el.id,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX,
      originY,
      currentX: initial.x,
      currentY: initial.y,
      snappedX: initial.snappedX,
      snappedY: initial.snappedY,
    });
    if (ribbonFeedback?.taskId === activeSlide.id && ribbonFeedback.tone === 'error') {
      setRibbonFeedback(null);
    }
  };

  const handleElementPointerMove = (
    e: ReactPointerEvent<HTMLDivElement>,
    el: SlideElement
  ) => {
    if (
      !dragSession ||
      !activeSlide ||
      dragSession.taskId !== activeSlide.id ||
      dragSession.elementId !== el.id ||
      dragSession.pointerId !== e.pointerId
    ) {
      return;
    }
    const next = computeSnappedPosition(
      el,
      dragSession.originX,
      dragSession.originY,
      e.clientX - dragSession.startClientX,
      e.clientY - dragSession.startClientY
    );
    setDragSession((prev) =>
      prev
        ? {
            ...prev,
            currentX: next.x,
            currentY: next.y,
            snappedX: next.snappedX,
            snappedY: next.snappedY,
          }
        : null
    );
  };

  const handleElementPointerUp = (
    e: ReactPointerEvent<HTMLDivElement>,
    el: SlideElement
  ) => {
    if (
      !dragSession ||
      !activeSlide ||
      dragSession.taskId !== activeSlide.id ||
      dragSession.elementId !== el.id ||
      dragSession.pointerId !== e.pointerId
    ) {
      return;
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const finalPos = computeSnappedPosition(
      el,
      dragSession.originX,
      dragSession.originY,
      e.clientX - dragSession.startClientX,
      e.clientY - dragSession.startClientY
    );
    const key = elementKey(activeSlide.id, el.id);
    const result = submitSlideFix(activeSlide.id, el.id, {
      kind: 'align',
      x: finalPos.x,
      y: finalPos.y,
    });
    setDragSession(null);

    if (result.accepted) {
      setDroppedOffsets((prev) => {
        if (!(key in prev)) {
          return prev;
        }
        const next = { ...prev };
        delete next[key];
        return next;
      });
      setRibbonFeedback({
        taskId: activeSlide.id,
        tone: 'success',
        message: result.completed
          ? 'Aligned to Smart Guides · Slide ready'
          : 'Aligned to Smart Guides',
      });
    } else {
      setDroppedOffsets((prev) => ({
        ...prev,
        [key]: { x: finalPos.x, y: finalPos.y },
      }));
      setRibbonFeedback({
        taskId: activeSlide.id,
        tone: 'error',
        message: result.reason ?? 'Align closer to the pink Smart Guides.',
      });
    }
  };

  const handleElementPointerCancel = (
    e: ReactPointerEvent<HTMLDivElement>,
    el: SlideElement
  ) => {
    if (
      !dragSession ||
      !activeSlide ||
      dragSession.taskId !== activeSlide.id ||
      dragSession.elementId !== el.id ||
      dragSession.pointerId !== e.pointerId
    ) {
      return;
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragSession(null);
  };

  const handleInsertChartOption = (optionId: string) => {
    if (!activeSlide || !activeChartSlot) {
      return;
    }
    const result = submitSlideFix(activeSlide.id, activeChartSlot.id, {
      kind: 'insert_chart',
      optionId,
    });
    if (result.accepted) {
      setChartError(null);
      setRibbonFeedback({
        taskId: activeSlide.id,
        tone: 'success',
        message: result.completed ? 'Chart inserted · Slide ready' : 'Chart inserted',
      });
    } else {
      const reason = result.reason ?? 'That chart does not match the slide topic.';
      setChartError(reason);
      setRibbonFeedback({
        taskId: activeSlide.id,
        tone: 'error',
        message: reason,
      });
    }
  };

  const handleSubmitTypo = (el: SlideElement, replacementText: string) => {
    if (!activeSlide) {
      return;
    }
    const trimmed = replacementText.trim();
    if (!trimmed) {
      setTypoError('Enter a corrected word or pick a suggestion.');
      return;
    }
    const result = submitSlideFix(activeSlide.id, el.id, {
      kind: 'fix_typo',
      text: trimmed,
    });
    if (result.accepted) {
      setTypoError(null);
      setTypoDraft('');
      setSpellPopoverOpen(false);
      setRibbonFeedback({
        taskId: activeSlide.id,
        tone: 'success',
        message: result.completed
          ? 'Spelling corrected · Slide ready'
          : 'Spelling corrected',
      });
    } else {
      const reason = result.reason ?? 'Check spelling and try again.';
      setTypoError(reason);
      setRibbonFeedback({
        taskId: activeSlide.id,
        tone: 'error',
        message: reason,
      });
    }
  };

  const handleTypoFormSubmit = (e: FormEvent<HTMLFormElement>, el: SlideElement) => {
    e.preventDefault();
    handleSubmitTypo(el, typoDraft);
  };

  const pulseChartPanel = () => {
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
    }
    setChartPanelPulse(true);
    pulseTimerRef.current = window.setTimeout(() => {
      setChartPanelPulse(false);
      pulseTimerRef.current = null;
    }, 600);
  };

  const draggedElement = useMemo(() => {
    if (!activeSlide || !dragSession || dragSession.taskId !== activeSlide.id) {
      return null;
    }
    return activeSlide.elements.find((el) => el.id === dragSession.elementId) ?? null;
  }, [activeSlide, dragSession]);

  return (
    <div className="flex h-full flex-col bg-white text-[#201F1E] select-none font-sans text-[13px]">
      <div className="flex h-10 shrink-0 items-center justify-between bg-[#B7472A] px-3 text-white">
        <div className="flex min-w-0 items-center gap-2">
          <Presentation className="h-4 w-4 shrink-0 text-white/95" />
          <span className="font-semibold tracking-tight">Slides 365</span>
          {activeSlide && (
            <>
              <span className="text-white/45">—</span>
              <span className="truncate text-[12px] font-normal text-white/95">
                {activeSlide.deckName}
              </span>
            </>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2 text-[11px] text-white/95 tabular-nums">
          <span className="rounded bg-white/15 px-1.5 py-0.5 font-medium">
            {pendingSlides.length} pending
          </span>
          <span className="text-white/40">|</span>
          <span>{formatShiftTime(sim.shiftMinutes)}</span>
        </div>
      </div>

      <div className="flex shrink-0 flex-col border-b border-[#E1DFDD] bg-[#F3F2F1]">
        <div className="flex h-8 items-center justify-between gap-2 px-3 text-[12px]">
          <div className="flex items-center gap-3.5">
            {RIBBON_TABS.map((tab) => {
              const isActive = activeIssueMeta
                ? activeIssueMeta.tab === tab
                : tab === 'Home';
              return (
                <span
                  key={tab}
                  className={
                    isActive
                      ? 'border-b-2 border-[#B7472A] py-1 font-semibold text-[#B7472A]'
                      : 'text-[#605E5C]'
                  }
                >
                  {tab}
                </span>
              );
            })}
          </div>
          {activeSlide && (
            <div className="flex min-w-0 items-center gap-2 text-[11px] tabular-nums">
              {activeIssueMeta && (
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 font-semibold ${activeIssueMeta.badgeClass}`}
                >
                  {activeSlide.issueKind === 'align_element' ? (
                    <AlignHorizontalJustifyCenter className="h-3 w-3" />
                  ) : activeSlide.issueKind === 'insert_chart' ? (
                    <BarChart3 className="h-3 w-3" />
                  ) : (
                    <SpellCheck2 className="h-3 w-3" />
                  )}
                  {activeIssueMeta.label}
                </span>
              )}
              <span className="hidden truncate text-[#605E5C] sm:inline">
                {activeSlide.presenter}
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 text-[#605E5C]">
                <Clock className="h-3 w-3" />
                Due by {formatShiftTime(activeSlide.dueAtMin)}
              </span>
            </div>
          )}
        </div>

        {activeSlide && (
          <div className="flex min-h-8 items-center justify-between gap-3 border-t border-[#E1DFDD]/80 bg-[#FAF9F8] px-3 py-1 text-[11.5px]">
            <div className="flex min-w-0 items-center gap-2">
              {activeSlide.status === 'completed' ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#DFF6DD] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#107C41]">
                  <CheckCircle2 className="h-3 w-3" />
                  Ready
                </span>
              ) : activeSlide.status === 'missed' ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#FDE7E9] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#A4262C]">
                  <AlertCircle className="h-3 w-3" />
                  SLA Missed
                </span>
              ) : (
                <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#FCECE8] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#B7472A]">
                  Action
                </span>
              )}
              <span className="truncate text-[#323130]">{activeSlide.instruction}</span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {activeFeedback && (
                <span
                  className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium ${
                    activeFeedback.tone === 'success'
                      ? 'bg-[#DFF6DD] text-[#107C41]'
                      : 'bg-[#FDE7E9] text-[#A4262C]'
                  }`}
                >
                  {activeFeedback.tone === 'success' ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    <AlertCircle className="h-3 w-3" />
                  )}
                  {activeFeedback.message}
                </span>
              )}
              {activeSlide.status !== 'pending' && nextPendingSlide && (
                <button
                  type="button"
                  onClick={() => setSelectedSlideId(nextPendingSlide.id)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded bg-[#B7472A] px-2 py-0.5 text-[11px] font-medium text-white hover:bg-[#9C3B22]"
                >
                  Next Deck
                  <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside className="flex w-48 shrink-0 flex-col border-r border-[#E1DFDD] bg-[#FAF9F8]">
          <div className="flex h-7 shrink-0 items-center justify-between border-b border-[#EDEBE9] px-2.5 text-[11px] font-semibold text-[#605E5C]">
            <span>Slide Decks</span>
            <span className="tabular-nums">{allSlides.length}</span>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-2">
            {allSlides.length === 0 ? (
              <div className="rounded border border-dashed border-[#D2D0CE] bg-white px-2.5 py-4 text-center text-[11px] text-[#605E5C]">
                No decks in queue yet.
              </div>
            ) : (
              allSlides.map((slide) => {
                const isSelected = activeSlide?.id === slide.id;
                const issuesLeft = countRemainingIssues(slide);
                return (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => setSelectedSlideId(slide.id)}
                    className={`group flex w-full cursor-pointer flex-col gap-1.5 rounded border p-1.5 text-left transition-colors ${
                      isSelected
                        ? 'border-[#B7472A] bg-[#FFF5F2] shadow-xs'
                        : 'border-[#E1DFDD] bg-white hover:border-[#C8C6C4] hover:bg-[#FAF9F8]'
                    }`}
                  >
                    <div className="flex items-start gap-1.5">
                      <span
                        className={`w-4 shrink-0 pt-0.5 text-right text-[10px] font-semibold tabular-nums ${
                          isSelected ? 'text-[#B7472A]' : 'text-[#605E5C]'
                        }`}
                      >
                        {slide.slideNumber}
                      </span>
                      <div
                        className={`relative aspect-[16/9] flex-1 overflow-hidden rounded-xs border bg-white ${
                          isSelected ? 'border-[#B7472A]/70' : 'border-[#D2D0CE]'
                        }`}
                      >
                        {slide.elements.map((el) => {
                          const isUnresolved =
                            slide.status === 'pending' && el.interactive && !el.resolved;
                          return (
                            <div
                              key={el.id}
                              style={{
                                left: toPctX(el.x),
                                top: toPctY(el.y),
                                width: toPctX(el.width),
                                height: toPctY(el.height),
                              }}
                              className={`absolute rounded-[1px] ${
                                el.kind === 'headline'
                                  ? isUnresolved
                                    ? 'bg-[#FDE7E9] ring-1 ring-[#A4262C]'
                                    : 'bg-[#323130]/20'
                                  : el.kind === 'placeholder'
                                    ? 'border border-dashed border-[#B7472A] bg-[#FCECE8]/70'
                                    : isUnresolved
                                      ? 'bg-[#B7472A]/25 ring-1 ring-[#B7472A]'
                                      : 'bg-[#E1DFDD]'
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>

                    <div className="pl-5">
                      <div className="truncate text-[11px] font-semibold text-[#201F1E]">
                        {slide.deckName}
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-1 text-[10px]">
                        <span className="truncate text-[#605E5C]">{slide.presenter}</span>
                        {slide.status === 'completed' ? (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-[#DFF6DD] px-1 py-0.25 font-semibold text-[#107C41]">
                            <Check className="h-2.5 w-2.5" />
                            Ready
                          </span>
                        ) : slide.status === 'missed' ? (
                          <span className="shrink-0 rounded bg-[#FDE7E9] px-1 py-0.25 font-semibold text-[#A4262C]">
                            Missed
                          </span>
                        ) : (
                          <span className="shrink-0 rounded bg-[#B7472A] px-1.25 py-0.25 font-semibold text-white tabular-nums">
                            {issuesLeft}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <div
          ref={stageRef}
          className="relative flex min-w-0 flex-1 items-center justify-center overflow-hidden bg-[#EDEBE9] p-3"
        >
          {!activeSlide ? (
            <div className="flex max-w-xs flex-col items-center rounded border border-[#E1DFDD] bg-white px-6 py-8 text-center shadow-xs">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#FCECE8] text-[#B7472A]">
                <Presentation className="h-5 w-5" />
              </div>
              <div className="text-[14px] font-semibold text-[#201F1E]">
                No Active Presentations
              </div>
              <p className="mt-1 text-[12px] text-[#605E5C]">
                Executive slide decks awaiting layout polish, chart insertion, or copy review will
                appear here automatically.
              </p>
            </div>
          ) : (
            <div
              ref={canvasRef}
              style={{
                width: canvasDimensions ? `${canvasDimensions.width}px` : '100%',
                height: canvasDimensions ? `${canvasDimensions.height}px` : undefined,
                containerType: 'inline-size',
              }}
              className="relative aspect-[16/9] max-w-full rounded-[2px] border border-[#D2D0CE] bg-white shadow-[0_6px_24px_rgba(0,0,0,0.14)]"
            >
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-[1.2%]"
                style={{
                  backgroundColor: activeSlide.elements[0]?.accentColor ?? '#B7472A',
                }}
              />

              <div className="pointer-events-none absolute right-[2.8%] bottom-[2.2%] text-[clamp(7px,1.2cqw,10px)] font-medium text-[#A19F9D] tabular-nums">
                Northstar Ops · {activeSlide.deckName} · Slide {activeSlide.slideNumber}
              </div>

              {dragSession &&
                draggedElement &&
                typeof draggedElement.targetX === 'number' &&
                typeof draggedElement.targetY === 'number' && (
                  <>
                    <div
                      style={{
                        left: toPctX(draggedElement.targetX),
                        top: toPctY(draggedElement.targetY),
                        width: toPctX(draggedElement.width),
                        height: toPctY(draggedElement.height),
                      }}
                      className="pointer-events-none absolute z-10 rounded-[3px] border border-dashed border-[#E3008C]/50 bg-[#E3008C]/[0.04]"
                    />
                    {dragSession.snappedX && (
                      <div
                        style={{ left: toPctX(draggedElement.targetX) }}
                        className="pointer-events-none absolute top-0 bottom-0 z-20 border-l-[1.5px] border-dashed border-[#E3008C]"
                      />
                    )}
                    {dragSession.snappedY && (
                      <div
                        style={{ top: toPctY(draggedElement.targetY) }}
                        className="pointer-events-none absolute right-0 left-0 z-20 border-t-[1.5px] border-dashed border-[#E3008C]"
                      />
                    )}
                  </>
                )}

              {activeSlide.elements.map((el) => {
                const key = elementKey(activeSlide.id, el.id);
                const isDraggingThis =
                  dragSession?.taskId === activeSlide.id && dragSession.elementId === el.id;
                const dropped = droppedOffsets[key];
                const renderX = isDraggingThis
                  ? dragSession.currentX
                  : !el.resolved && dropped
                    ? dropped.x
                    : el.x;
                const renderY = isDraggingThis
                  ? dragSession.currentY
                  : !el.resolved && dropped
                    ? dropped.y
                    : el.y;

                const isPendingAlign =
                  activeSlide.status === 'pending' &&
                  el.interactive &&
                  !el.resolved &&
                  el.issueKind === 'align_element';
                const isPendingChart =
                  activeSlide.status === 'pending' &&
                  el.interactive &&
                  !el.resolved &&
                  el.issueKind === 'insert_chart';
                const isPendingTypo =
                  activeSlide.status === 'pending' &&
                  el.interactive &&
                  !el.resolved &&
                  el.issueKind === 'fix_typo';

                const snappedBoth = Boolean(
                  isDraggingThis && dragSession?.snappedX && dragSession?.snappedY
                );
                const accent = el.accentColor ?? '#B7472A';
                const isCompactCard = el.height <= 90;

                if (el.kind === 'headline') {
                  const typoSegments = isPendingTypo
                    ? splitAroundTypo(el.bodyText, el.typoWord)
                    : null;

                  return (
                    <div
                      key={el.id}
                      style={{
                        left: toPctX(renderX),
                        top: toPctY(renderY),
                        width: toPctX(el.width),
                        height: toPctY(el.height),
                      }}
                      className="absolute z-20 flex flex-col justify-center border-b border-[#EDEBE9] pb-[0.8%]"
                    >
                      <div
                        className="font-semibold tracking-wider uppercase"
                        style={{
                          color: accent,
                          fontSize: 'clamp(7px, 1.35cqw, 11px)',
                          lineHeight: 1.15,
                        }}
                      >
                        {el.label}
                      </div>
                      <div
                        className="mt-[0.4%] truncate font-bold tracking-tight text-[#201F1E]"
                        style={{
                          fontSize: 'clamp(11px, 2.85cqw, 22px)',
                          lineHeight: 1.2,
                        }}
                      >
                        {typoSegments ? (
                          <>
                            {typoSegments.before}
                            <button
                              type="button"
                              onClick={() => setSpellPopoverOpen((open) => !open)}
                              className="inline cursor-pointer rounded-xs bg-[#FDE7E9]/50 px-0.5 font-bold text-[#201F1E] underline decoration-[#A4262C] decoration-wavy underline-offset-4 hover:bg-[#FDE7E9]"
                            >
                              {typoSegments.match}
                            </button>
                            {typoSegments.after}
                          </>
                        ) : (
                          el.bodyText
                        )}
                      </div>

                      {isPendingTypo && activeTypoElement?.id === el.id && spellPopoverOpen && (
                        <div className="absolute top-[106%] left-0 z-30 w-[290px] max-w-full rounded border border-[#D2D0CE] bg-white p-2.5 text-[12px] text-[#201F1E] shadow-[0_8px_24px_rgba(0,0,0,0.18)]">
                          <div className="flex items-center justify-between border-b border-[#EDEBE9] pb-1.5">
                            <div className="flex items-center gap-1.5">
                              <SpellCheck2 className="h-3.5 w-3.5 text-[#A4262C]" />
                              <span className="font-semibold text-[#201F1E]">Spelling</span>
                              {el.typoWord && (
                                <span className="rounded bg-[#FDE7E9] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#A4262C]">
                                  {el.typoWord}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => setSpellPopoverOpen(false)}
                              aria-label="Close spelling popover"
                              className="cursor-pointer rounded p-0.5 text-[#605E5C] hover:bg-[#F3F2F1] hover:text-[#201F1E]"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {el.typoSuggestions && el.typoSuggestions.length > 0 && (
                            <div className="mt-2">
                              <div className="mb-1 text-[10.5px] font-medium text-[#605E5C]">
                                Suggestions
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {el.typoSuggestions.map((suggestion) => (
                                  <button
                                    key={suggestion}
                                    type="button"
                                    onClick={() => handleSubmitTypo(el, suggestion)}
                                    className="cursor-pointer rounded border border-[#D2D0CE] bg-[#FAF9F8] px-2 py-1 text-[11.5px] font-medium text-[#201F1E] hover:border-[#B7472A] hover:bg-[#FCECE8] hover:text-[#9A341C]"
                                  >
                                    {suggestion}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          <form
                            onSubmit={(e) => handleTypoFormSubmit(e, el)}
                            className="mt-2.5 flex items-center gap-1.5"
                          >
                            <input
                              type="text"
                              value={typoDraft}
                              onChange={(e) => {
                                setTypoDraft(e.target.value);
                                setTypoError(null);
                              }}
                              placeholder="Type replacement..."
                              className="h-7 min-w-0 flex-1 rounded-xs border border-[#8A8886] bg-white px-2 text-[12px] text-[#201F1E] outline-none focus:border-[#B7472A]"
                            />
                            <button
                              type="submit"
                              className="h-7 shrink-0 cursor-pointer rounded-xs bg-[#B7472A] px-2.5 text-[11.5px] font-semibold text-white hover:bg-[#9C3B22]"
                            >
                              Apply
                            </button>
                          </form>

                          {typoError && (
                            <div className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-[#A4262C]">
                              <AlertCircle className="h-3 w-3 shrink-0" />
                              <span>{typoError}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                }

                if (el.kind === 'placeholder') {
                  return (
                    <button
                      key={el.id}
                      type="button"
                      onClick={pulseChartPanel}
                      style={{
                        left: toPctX(renderX),
                        top: toPctY(renderY),
                        width: toPctX(el.width),
                        height: toPctY(el.height),
                      }}
                      className={`absolute flex flex-col items-center justify-center rounded-[4px] border-2 border-dashed p-[3%] text-center transition-colors ${
                        isPendingChart
                          ? 'cursor-pointer border-[#B7472A]/70 bg-[#FFF8F6] hover:border-[#B7472A] hover:bg-[#FCECE8]/60'
                          : 'border-[#C8C6C4] bg-[#FAF9F8]'
                      }`}
                    >
                      <div className="mb-[2%] flex h-[28%] aspect-square items-center justify-center rounded-full bg-[#FCECE8] text-[#B7472A]">
                        <BarChart3 className="h-[55%] w-[55%]" />
                      </div>
                      <div
                        className="font-semibold text-[#B7472A]"
                        style={{ fontSize: 'clamp(9px, 1.85cqw, 14px)' }}
                      >
                        Click to insert chart
                      </div>
                      <div
                        className="mt-[1%] text-[#605E5C]"
                        style={{ fontSize: 'clamp(7.5px, 1.4cqw, 11px)' }}
                      >
                        {el.bodyText}
                      </div>
                    </button>
                  );
                }

                const frameBorderClass = isPendingAlign
                  ? snappedBoth
                    ? 'border-[#E3008C] ring-2 ring-[#E3008C]/25'
                    : 'border-[#B7472A] shadow-[0_4px_14px_rgba(183,71,42,0.18)]'
                  : 'border-[#E1DFDD]';

                return (
                  <div
                    key={el.id}
                    onPointerDown={(e) => handleElementPointerDown(e, el)}
                    onPointerMove={(e) => handleElementPointerMove(e, el)}
                    onPointerUp={(e) => handleElementPointerUp(e, el)}
                    onPointerCancel={(e) => handleElementPointerCancel(e, el)}
                    style={{
                      left: toPctX(renderX),
                      top: toPctY(renderY),
                      width: toPctX(el.width),
                      height: toPctY(el.height),
                      touchAction: isPendingAlign ? 'none' : undefined,
                    }}
                    className={`absolute flex flex-col rounded-[4px] border bg-[#FAF9F8] transition-shadow ${frameBorderClass} ${
                      isPendingAlign
                        ? 'z-20 cursor-grab active:cursor-grabbing'
                        : 'z-10'
                    }`}
                  >
                    <div
                      className="h-[3.5px] w-full shrink-0 rounded-t-[3px]"
                      style={{ backgroundColor: accent }}
                    />

                    {isPendingAlign && (
                      <>
                        <span
                          className={`pointer-events-none absolute -top-[4px] -left-[4px] h-[7px] w-[7px] border bg-white ${
                            snappedBoth ? 'border-[#E3008C]' : 'border-[#B7472A]'
                          }`}
                        />
                        <span
                          className={`pointer-events-none absolute -top-[4px] -right-[4px] h-[7px] w-[7px] border bg-white ${
                            snappedBoth ? 'border-[#E3008C]' : 'border-[#B7472A]'
                          }`}
                        />
                        <span
                          className={`pointer-events-none absolute -bottom-[4px] -left-[4px] h-[7px] w-[7px] border bg-white ${
                            snappedBoth ? 'border-[#E3008C]' : 'border-[#B7472A]'
                          }`}
                        />
                        <span
                          className={`pointer-events-none absolute -right-[4px] -bottom-[4px] h-[7px] w-[7px] border bg-white ${
                            snappedBoth ? 'border-[#E3008C]' : 'border-[#B7472A]'
                          }`}
                        />
                        <div
                          className={`pointer-events-none absolute -top-[19px] right-1 inline-flex items-center gap-1 rounded-xs px-1.5 py-0.5 text-[9.5px] font-semibold text-white shadow-xs ${
                            snappedBoth ? 'bg-[#E3008C]' : 'bg-[#B7472A]'
                          }`}
                        >
                          <Move className="h-2.5 w-2.5" />
                          {snappedBoth ? 'Snapped' : 'Drag to align'}
                        </div>
                      </>
                    )}

                    {el.kind === 'kpi_card' ? (
                      <div
                        className={`flex min-h-0 flex-1 flex-col justify-between overflow-hidden ${
                          isCompactCard ? 'px-[5%] py-[3%]' : 'px-[7%] py-[6%]'
                        }`}
                      >
                        <div
                          className="truncate font-semibold tracking-wide text-[#605E5C] uppercase"
                          style={{
                            fontSize: isCompactCard
                              ? 'clamp(7px, 1.35cqw, 10px)'
                              : 'clamp(7.5px, 1.5cqw, 11px)',
                          }}
                        >
                          {el.label}
                        </div>
                        <div
                          className="truncate font-bold tracking-tight text-[#201F1E] tabular-nums"
                          style={{
                            fontSize: isCompactCard
                              ? 'clamp(10px, 2.3cqw, 17px)'
                              : 'clamp(11px, 2.9cqw, 22px)',
                            lineHeight: 1.15,
                          }}
                        >
                          {el.bodyText}
                        </div>
                        {!isCompactCard && (
                          <div className="flex items-center gap-1.5">
                            <span
                              className="h-[4px] w-[28%] rounded-full"
                              style={{ backgroundColor: accent }}
                            />
                            <span className="h-[4px] flex-1 rounded-full bg-[#E1DFDD]" />
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-[4%] py-[3.5%]">
                        <div className="shrink-0">
                          <div
                            className="truncate font-semibold text-[#201F1E]"
                            style={{ fontSize: 'clamp(8px, 1.65cqw, 12.5px)', lineHeight: 1.2 }}
                          >
                            {el.label}
                          </div>
                          <div
                            className="truncate text-[#605E5C]"
                            style={{ fontSize: 'clamp(7px, 1.3cqw, 10px)', lineHeight: 1.2 }}
                          >
                            {el.bodyText}
                          </div>
                        </div>
                        <div className="mt-[2%] min-h-0 flex-1">
                          {el.chartVisual && (
                            <SlideChartSvg visual={el.chartVisual} accentColor={accent} />
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {activeChartSlot && activeChartSlot.chartOptions && (
          <aside
            className={`flex w-60 shrink-0 flex-col border-l border-[#E1DFDD] bg-white transition-shadow ${
              chartPanelPulse ? 'ring-2 ring-[#B7472A] ring-inset' : ''
            }`}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[#EDEBE9] px-3 py-2">
              <div className="flex items-center gap-1.5">
                <BarChart3 className="h-4 w-4 text-[#B7472A]" />
                <span className="text-[12.5px] font-semibold text-[#201F1E]">Insert Chart</span>
              </div>
              <span className="rounded bg-[#FCECE8] px-1.5 py-0.5 text-[10px] font-semibold text-[#B7472A]">
                Pick 1
              </span>
            </div>

            <div className="border-b border-[#EDEBE9] bg-[#FAF9F8] px-3 py-1.5 text-[11px] text-[#605E5C]">
              Select the chart that matches{' '}
              <span className="font-semibold text-[#201F1E]">{activeSlide?.slideTitle}</span>.
            </div>

            {chartError && (
              <div className="mx-2.5 mt-2.5 flex items-start gap-1.5 rounded border border-[#F1C1C9] bg-[#FDE7E9] px-2.5 py-2 text-[11px] font-medium text-[#A4262C]">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{chartError}</span>
              </div>
            )}

            <div className="flex-1 space-y-2 overflow-y-auto p-2.5">
              {activeChartSlot.chartOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleInsertChartOption(opt.id)}
                  className="group flex w-full cursor-pointer flex-col rounded border border-[#E1DFDD] bg-white p-2 text-left transition-colors hover:border-[#B7472A] hover:bg-[#FFF8F6]"
                >
                  <div className="mb-1.5 h-16 w-full rounded-xs border border-[#EDEBE9] bg-[#FAF9F8] px-1 py-0.5">
                    <SlideChartSvg visual={opt.visual} compact />
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[12px] font-semibold text-[#201F1E] group-hover:text-[#B7472A]">
                      {opt.label}
                    </span>
                    <span className="shrink-0 text-[10px] font-semibold text-[#B7472A] opacity-0 transition-opacity group-hover:opacity-100">
                      Insert
                    </span>
                  </div>
                  <span className="mt-0.5 text-[10.5px] leading-snug text-[#605E5C]">
                    {opt.subtitle}
                  </span>
                </button>
              ))}
            </div>
          </aside>
        )}
      </div>

      <div className="flex h-6 shrink-0 items-center justify-between border-t border-[#E1DFDD] bg-[#F3F2F1] px-3 text-[11px] text-[#605E5C] tabular-nums">
        <div className="truncate">
          {activeSlide
            ? `Slide ${activeSlide.slideNumber} · ${activeSlide.deckName} · ${remainingIssues} ${remainingIssues === 1 ? 'issue' : 'issues'} remaining`
            : 'No active slide · 0 issues remaining'}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span>Notes</span>
          <span className="font-medium text-[#323130]">100%</span>
        </div>
      </div>
    </div>
  );
}
