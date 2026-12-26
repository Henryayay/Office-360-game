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
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  Hash,
  Move,
  Presentation,
  Sparkles,
  SpellCheck2,
} from 'lucide-react';
import {
  SLIDE_CANVAS_HEIGHT,
  SLIDE_CANVAS_WIDTH,
  SLIDE_SNAP_TOLERANCE_BY_DIFFICULTY,
  type SlideChartOption,
  type SlideChartVisual,
  type SlideElement,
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
  hasDragged: boolean;
  guideX: number | null;
  guideY: number | null;
  snappedTargetX: boolean;
  snappedTargetY: boolean;
}

interface RibbonFeedback {
  taskId: string;
  tone: 'success' | 'error';
  message: string;
}

interface UnlockedTypoState {
  key: string;
  word: string;
}

const RIBBON_TABS = ['Home', 'Insert', 'Arrange', 'Review'] as const;
const DRAG_THRESHOLD_PX = 6;
const HEALTHY_DRAG_PENALTY_PX = 18;

const DECOY_CHART_POOL: readonly Omit<SlideChartOption, 'correct'>[] = [
  {
    id: 'decoy-arr-ramp',
    label: 'Quarterly ARR Bookings',
    subtitle: 'Q1 $4.1M -> Q4 $6.8M (+66% YoY)',
    visual: 'bar_growth',
  },
  {
    id: 'decoy-margin-line',
    label: 'GAAP Margin Trajectory',
    subtitle: 'Q1 71.2% -> Q4 78.4% (+720 bps)',
    visual: 'line_margin',
  },
  {
    id: 'decoy-tier-mix',
    label: 'Segment Share Breakdown',
    subtitle: 'Enterprise 58% | Mid-Market 29% | SMB 13%',
    visual: 'pie_mix',
  },
  {
    id: 'decoy-infra-cost',
    label: 'Quarterly Cloud Spend',
    subtitle: 'Compute spend trajectory (-24% QoQ)',
    visual: 'bar_cost',
  },
];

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

function elementKey(taskId: string, elementId: string): string {
  return `${taskId}:${elementId}`;
}

function toPctX(px: number): string {
  return `${(px / SLIDE_CANVAS_WIDTH) * 100}%`;
}

function toPctY(px: number): string {
  return `${(px / SLIDE_CANVAS_HEIGHT) * 100}%`;
}

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function formatPenaltyMessage(
  reason: string | undefined,
  fallback: string,
  kpiDelta: number | undefined
): string {
  const base = reason ?? fallback;
  if (typeof kpiDelta === 'number' && kpiDelta < 0 && !base.includes('KPI')) {
    return `${base} (${kpiDelta} KPI)`;
  }
  return base;
}

function extractCleanWord(token: string): string {
  return token.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, '');
}

function isWordClickable(token: string): boolean {
  const clean = extractCleanWord(token);
  return /[a-zA-Z]{2,}/.test(clean);
}

function buildHealthyChartOptions(el: SlideElement): SlideChartOption[] {
  const currentVisual: SlideChartVisual = el.chartVisual ?? 'bar_growth';
  const currentOption: SlideChartOption = {
    id: `current-${el.id}`,
    label: el.label,
    subtitle: el.bodyText,
    visual: currentVisual,
    correct: true,
  };
  const decoys = DECOY_CHART_POOL.filter((item) => item.visual !== currentVisual)
    .slice(0, 3)
    .map((item) => ({
      ...item,
      id: `${item.id}-${el.id}`,
      correct: false,
    }));
  const combined = [currentOption, ...decoys];
  const shift = hashString(el.id) % combined.length;
  return [...combined.slice(shift), ...combined.slice(0, shift)];
}

function elementKindLabel(kind: SlideElement['kind']): string {
  switch (kind) {
    case 'headline':
      return 'Headline';
    case 'kpi_card':
      return 'KPI Card';
    case 'chart':
      return 'Chart';
    case 'placeholder':
      return 'Chart Frame';
  }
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
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [dragSession, setDragSession] = useState<DragSession | null>(null);
  const [droppedOffsets, setDroppedOffsets] = useState<Record<string, { x: number; y: number }>>(
    {}
  );
  const [ribbonFeedback, setRibbonFeedback] = useState<RibbonFeedback | null>(null);
  const [inspectorFeedback, setInspectorFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);
  const [unlockedTypo, setUnlockedTypo] = useState<UnlockedTypoState | null>(null);
  const [typoDraft, setTypoDraft] = useState('');
  const [dataDraft, setDataDraft] = useState('');
  const [stageBounds, setStageBounds] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const typoInputRef = useRef<HTMLInputElement | null>(null);
  const prevPendingCountRef = useRef<number>(0);

  const snapTolerance = SLIDE_SNAP_TOLERANCE_BY_DIFFICULTY[sim.difficulty];
  const allowTypoSuggestions = sim.difficulty === 'intern' || sim.difficulty === 'analyst';

  const allSlides = useMemo(() => {
    const slides = sim.tasks.filter((t): t is SlideTask => t.app === 'slides');
    const pending = slides
      .filter((s) => s.status === 'pending')
      .sort((a, b) =>
        a.dueAtMin !== b.dueAtMin ? a.dueAtMin - b.dueAtMin : a.createdAtMin - b.createdAtMin
      );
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

  const isOnboarding = Boolean(
    activeSlide && (activeSlide.isOnboarding || activeSlide.id.startsWith('onboard-'))
  );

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
    setSelectedElementId(null);
    setUnlockedTypo(null);
    setTypoDraft('');
    setDataDraft('');
    setInspectorFeedback(null);
  }, [activeSlide?.id]);

  useEffect(() => {
    setTypoDraft('');
    setDataDraft('');
    setInspectorFeedback(null);
  }, [selectedElementId]);

  useEffect(() => {
    if (unlockedTypo && typoInputRef.current) {
      typoInputRef.current.focus();
    }
  }, [unlockedTypo]);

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

  const selectedElement = useMemo(() => {
    if (!activeSlide || !selectedElementId) {
      return null;
    }
    return activeSlide.elements.find((el) => el.id === selectedElementId) ?? null;
  }, [activeSlide, selectedElementId]);

  const remainingIssues = activeSlide ? countRemainingIssues(activeSlide) : 0;
  const totalIssues = activeSlide
    ? Math.max(activeSlide.totalIssues ?? remainingIssues, remainingIssues)
    : 0;
  const fixedCount = Math.max(0, totalIssues - remainingIssues);

  const activeFeedback =
    activeSlide && ribbonFeedback?.taskId === activeSlide.id ? ribbonFeedback : null;

  const nextPendingSlide = useMemo(() => {
    if (!activeSlide) {
      return pendingSlides[0] ?? null;
    }
    return pendingSlides.find((s) => s.id !== activeSlide.id) ?? null;
  }, [activeSlide, pendingSlides]);

  const activeRibbonTab = useMemo<(typeof RIBBON_TABS)[number]>(() => {
    if (dragSession?.hasDragged) {
      return 'Arrange';
    }
    if (!selectedElement) {
      return 'Home';
    }
    if (selectedElement.kind === 'chart' || selectedElement.kind === 'placeholder') {
      return 'Insert';
    }
    if (selectedElement.kind === 'headline') {
      return 'Review';
    }
    return 'Home';
  }, [dragSession?.hasDragged, selectedElement]);

  const canvasDimensions = useMemo(() => {
    const padX = 24;
    const padY = 18;
    const availW = Math.max(240, stageBounds.width - padX);
    const availH = Math.max(135, stageBounds.height - padY);
    if (stageBounds.width <= 0 || stageBounds.height <= 0) {
      return null;
    }
    const widthByHeight = (availH * SLIDE_CANVAS_WIDTH) / SLIDE_CANVAS_HEIGHT;
    const width = Math.floor(Math.min(availW, widthByHeight, 740));
    const height = Math.floor((width * SLIDE_CANVAS_HEIGHT) / SLIDE_CANVAS_WIDTH);
    return { width, height };
  }, [stageBounds.height, stageBounds.width]);

  const getElementPosition = (slide: SlideTask, el: SlideElement) => {
    const key = elementKey(slide.id, el.id);
    const dropped = droppedOffsets[key];
    if (!el.resolved && dropped) {
      return dropped;
    }
    return { x: el.x, y: el.y };
  };

  const computeSnappedPosition = (
    slide: SlideTask,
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

    const xCandidates: { snap: number; guide: number }[] = [
      { snap: Math.round((SLIDE_CANVAS_WIDTH - el.width) / 2), guide: SLIDE_CANVAS_WIDTH / 2 },
    ];
    const yCandidates: { snap: number; guide: number }[] = [];

    if (typeof el.targetX === 'number') {
      xCandidates.push({ snap: el.targetX, guide: el.targetX });
    }
    if (typeof el.targetY === 'number') {
      yCandidates.push({ snap: el.targetY, guide: el.targetY });
    }

    for (const sibling of slide.elements) {
      if (sibling.id === el.id) {
        continue;
      }
      const pos = getElementPosition(slide, sibling);
      xCandidates.push(
        { snap: pos.x, guide: pos.x },
        { snap: pos.x + sibling.width - el.width, guide: pos.x + sibling.width },
        {
          snap: Math.round(pos.x + (sibling.width - el.width) / 2),
          guide: pos.x + sibling.width / 2,
        }
      );
      yCandidates.push(
        { snap: pos.y, guide: pos.y },
        { snap: pos.y + sibling.height - el.height, guide: pos.y + sibling.height },
        {
          snap: Math.round(pos.y + (sibling.height - el.height) / 2),
          guide: pos.y + sibling.height / 2,
        }
      );
    }

    let bestX: { snap: number; guide: number; dist: number } | null = null;
    for (const c of xCandidates) {
      const dist = Math.abs(rawX - c.snap);
      if (dist <= snapTolerance && (!bestX || dist < bestX.dist)) {
        bestX = { ...c, dist };
      }
    }

    let bestY: { snap: number; guide: number; dist: number } | null = null;
    for (const c of yCandidates) {
      const dist = Math.abs(rawY - c.snap);
      if (dist <= snapTolerance && (!bestY || dist < bestY.dist)) {
        bestY = { ...c, dist };
      }
    }

    const finalX = bestX ? bestX.snap : Math.round(rawX);
    const finalY = bestY ? bestY.snap : Math.round(rawY);
    const snappedTargetX =
      typeof el.targetX === 'number' && Math.abs(finalX - el.targetX) <= snapTolerance;
    const snappedTargetY =
      typeof el.targetY === 'number' && Math.abs(finalY - el.targetY) <= snapTolerance;

    return {
      x: finalX,
      y: finalY,
      guideX: bestX ? bestX.guide : null,
      guideY: bestY ? bestY.guide : null,
      snappedTargetX,
      snappedTargetY,
    };
  };

  const handleElementPointerDown = (
    e: ReactPointerEvent<HTMLDivElement>,
    el: SlideElement
  ) => {
    if (!activeSlide || e.button !== 0) {
      return;
    }
    e.stopPropagation();
    setSelectedElementId(el.id);

    if (
      activeSlide.status !== 'pending' ||
      (el.kind !== 'kpi_card' && el.kind !== 'chart')
    ) {
      return;
    }

    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pos = getElementPosition(activeSlide, el);
    setDragSession({
      taskId: activeSlide.id,
      elementId: el.id,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: pos.x,
      originY: pos.y,
      currentX: pos.x,
      currentY: pos.y,
      hasDragged: false,
      guideX: null,
      guideY: null,
      snappedTargetX: false,
      snappedTargetY: false,
    });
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

    const dx = e.clientX - dragSession.startClientX;
    const dy = e.clientY - dragSession.startClientY;
    const isNowDragging = dragSession.hasDragged || Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX;
    if (!isNowDragging) {
      return;
    }

    const next = computeSnappedPosition(
      activeSlide,
      el,
      dragSession.originX,
      dragSession.originY,
      dx,
      dy
    );
    setDragSession((prev) =>
      prev
        ? {
            ...prev,
            hasDragged: true,
            currentX: next.x,
            currentY: next.y,
            guideX: next.guideX,
            guideY: next.guideY,
            snappedTargetX: next.snappedTargetX,
            snappedTargetY: next.snappedTargetY,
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

    const wasDrag = dragSession.hasDragged;
    const dx = e.clientX - dragSession.startClientX;
    const dy = e.clientY - dragSession.startClientY;
    const finalPos = computeSnappedPosition(
      activeSlide,
      el,
      dragSession.originX,
      dragSession.originY,
      dx,
      dy
    );
    const originX = dragSession.originX;
    const originY = dragSession.originY;
    setDragSession(null);

    if (!wasDrag) {
      return;
    }

    const movedDist = Math.hypot(finalPos.x - originX, finalPos.y - originY);
    const isAlignDefect = el.interactive && !el.resolved && el.issueKind === 'align_element';
    const key = elementKey(activeSlide.id, el.id);

    if (!isAlignDefect) {
      if (movedDist < HEALTHY_DRAG_PENALTY_PX) {
        return;
      }
      const result = submitSlideFix(activeSlide.id, el.id, {
        kind: 'align',
        x: finalPos.x,
        y: finalPos.y,
      });
      const msg = formatPenaltyMessage(
        result.reason,
        'Element is already properly aligned.',
        result.kpiDelta
      );
      setRibbonFeedback({ taskId: activeSlide.id, tone: 'error', message: msg });
      setInspectorFeedback({ tone: 'error', message: msg });
      return;
    }

    const result = submitSlideFix(activeSlide.id, el.id, {
      kind: 'align',
      x: finalPos.x,
      y: finalPos.y,
    });

    if (result.accepted) {
      setDroppedOffsets((prev) => {
        if (!(key in prev)) {
          return prev;
        }
        const next = { ...prev };
        delete next[key];
        return next;
      });
      const cleanNote = result.completed && activeSlide.mistakes === 0 ? ' · Clean QA!' : '';
      const msg = result.completed
        ? `Aligned · Slide ready${cleanNote}`
        : 'Aligned to grid';
      setRibbonFeedback({ taskId: activeSlide.id, tone: 'success', message: msg });
      setInspectorFeedback({ tone: 'success', message: msg });
    } else {
      setDroppedOffsets((prev) => ({
        ...prev,
        [key]: { x: finalPos.x, y: finalPos.y },
      }));
      const msg = formatPenaltyMessage(
        result.reason,
        'Still off-grid — align with sibling edges.',
        result.kpiDelta
      );
      setRibbonFeedback({ taskId: activeSlide.id, tone: 'error', message: msg });
      setInspectorFeedback({ tone: 'error', message: msg });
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

  const handleFlagWord = (el: SlideElement, rawToken: string) => {
    if (!activeSlide || activeSlide.status !== 'pending') {
      return;
    }
    const word = extractCleanWord(rawToken);
    if (!word) {
      return;
    }
    const result = submitSlideFix(activeSlide.id, el.id, {
      kind: 'flag_word',
      word,
    });
    const key = elementKey(activeSlide.id, el.id);
    if (result.accepted) {
      setUnlockedTypo({ key, word });
      setTypoDraft('');
      const msg = `Typo flagged: "${word}" — apply correction.`;
      setInspectorFeedback({ tone: 'success', message: msg });
    } else {
      const msg = formatPenaltyMessage(
        result.reason,
        `"${word}" is spelled correctly.`,
        result.kpiDelta
      );
      setRibbonFeedback({ taskId: activeSlide.id, tone: 'error', message: msg });
      setInspectorFeedback({ tone: 'error', message: msg });
    }
  };

  const handleSubmitTypoFix = (el: SlideElement, replacementText: string) => {
    if (!activeSlide || activeSlide.status !== 'pending') {
      return;
    }
    const trimmed = replacementText.trim();
    if (!trimmed) {
      setInspectorFeedback({ tone: 'error', message: 'Enter the corrected spelling.' });
      return;
    }
    const result = submitSlideFix(activeSlide.id, el.id, {
      kind: 'fix_typo',
      text: trimmed,
    });
    if (result.accepted) {
      setUnlockedTypo(null);
      setTypoDraft('');
      const cleanNote = result.completed && activeSlide.mistakes === 0 ? ' · Clean QA!' : '';
      const msg = result.completed
        ? `Copy fixed · Slide ready${cleanNote}`
        : 'Copy corrected';
      setRibbonFeedback({ taskId: activeSlide.id, tone: 'success', message: msg });
      setInspectorFeedback({ tone: 'success', message: msg });
    } else {
      const msg = formatPenaltyMessage(
        result.reason,
        'Spelling does not match.',
        result.kpiDelta
      );
      setRibbonFeedback({ taskId: activeSlide.id, tone: 'error', message: msg });
      setInspectorFeedback({ tone: 'error', message: msg });
    }
  };

  const handleTypoFormSubmit = (e: FormEvent<HTMLFormElement>, el: SlideElement) => {
    e.preventDefault();
    handleSubmitTypoFix(el, typoDraft);
  };

  const handleDataFormSubmit = (e: FormEvent<HTMLFormElement>, el: SlideElement) => {
    e.preventDefault();
    if (!activeSlide || activeSlide.status !== 'pending') {
      return;
    }
    const trimmed = dataDraft.trim();
    if (!trimmed) {
      setInspectorFeedback({ tone: 'error', message: 'Enter the verified KPI figure from Notes.' });
      return;
    }
    if (trimmed.toLowerCase() === el.bodyText.trim().toLowerCase()) {
      setInspectorFeedback({ tone: 'error', message: 'Value is unchanged.' });
      return;
    }
    const result = submitSlideFix(activeSlide.id, el.id, {
      kind: 'fix_data',
      value: trimmed,
    });
    if (result.accepted) {
      setDataDraft('');
      const cleanNote = result.completed && activeSlide.mistakes === 0 ? ' · Clean QA!' : '';
      const msg = result.completed
        ? `Metric verified · Slide ready${cleanNote}`
        : 'KPI metric updated';
      setRibbonFeedback({ taskId: activeSlide.id, tone: 'success', message: msg });
      setInspectorFeedback({ tone: 'success', message: msg });
    } else {
      const msg = formatPenaltyMessage(
        result.reason,
        'Metric does not match Speaker Notes.',
        result.kpiDelta
      );
      setRibbonFeedback({ taskId: activeSlide.id, tone: 'error', message: msg });
      setInspectorFeedback({ tone: 'error', message: msg });
    }
  };

  const handlePickChartOption = (el: SlideElement, opt: SlideChartOption, isHealthyCurrent: boolean) => {
    if (!activeSlide || activeSlide.status !== 'pending') {
      return;
    }
    if (isHealthyCurrent) {
      setInspectorFeedback({ tone: 'success', message: 'This chart is already active on the slide.' });
      return;
    }
    const result = submitSlideFix(activeSlide.id, el.id, {
      kind: 'insert_chart',
      optionId: opt.id,
    });
    if (result.accepted) {
      const cleanNote = result.completed && activeSlide.mistakes === 0 ? ' · Clean QA!' : '';
      const msg = result.completed
        ? `Chart verified · Slide ready${cleanNote}`
        : 'Chart updated';
      setRibbonFeedback({ taskId: activeSlide.id, tone: 'success', message: msg });
      setInspectorFeedback({ tone: 'success', message: msg });
    } else {
      const msg = formatPenaltyMessage(
        result.reason,
        'Chart does not match the slide data.',
        result.kpiDelta
      );
      setRibbonFeedback({ taskId: activeSlide.id, tone: 'error', message: msg });
      setInspectorFeedback({ tone: 'error', message: msg });
    }
  };

  const draggedElement = useMemo(() => {
    if (!activeSlide || !dragSession || dragSession.taskId !== activeSlide.id) {
      return null;
    }
    return activeSlide.elements.find((el) => el.id === dragSession.elementId) ?? null;
  }, [activeSlide, dragSession]);

  const inspectorChartOptions = useMemo(() => {
    if (!selectedElement) {
      return null;
    }
    if (selectedElement.kind !== 'placeholder' && selectedElement.kind !== 'chart') {
      return null;
    }
    if (
      selectedElement.interactive &&
      !selectedElement.resolved &&
      selectedElement.issueKind === 'insert_chart' &&
      selectedElement.chartOptions &&
      selectedElement.chartOptions.length > 0
    ) {
      return {
        isHealthyList: false,
        options: selectedElement.chartOptions,
      };
    }
    return {
      isHealthyList: true,
      options: buildHealthyChartOptions(selectedElement),
    };
  }, [selectedElement]);

  const selectedTypoUnlocked = Boolean(
    activeSlide &&
      selectedElement &&
      unlockedTypo &&
      unlockedTypo.key === elementKey(activeSlide.id, selectedElement.id) &&
      selectedElement.interactive &&
      !selectedElement.resolved &&
      selectedElement.issueKind === 'fix_typo'
  );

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
              const isActive = activeRibbonTab === tab;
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
              {isOnboarding ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[#F0C6BA] bg-[#FCECE8] px-1.5 py-0.5 font-semibold text-[#9A341C]">
                  Day 1 Guide
                </span>
              ) : activeSlide.status === 'pending' ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[#D2D0CE] bg-white px-1.5 py-0.5 font-semibold text-[#323130]">
                  QA Review · {remainingIssues} left
                </span>
              ) : null}

              {!isOnboarding && activeSlide.mistakes > 0 && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[#F1C1C9] bg-[#FDE7E9] px-1.5 py-0.5 font-semibold text-[#A4262C]">
                  Mistakes: {activeSlide.mistakes}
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
                  {activeSlide.mistakes === 0 ? 'Ready · Clean QA' : 'Ready'}
                </span>
              ) : activeSlide.status === 'missed' ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#FDE7E9] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#A4262C]">
                  <AlertCircle className="h-3 w-3" />
                  SLA Missed
                </span>
              ) : isOnboarding ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#FCECE8] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#B7472A]">
                  Guide
                </span>
              ) : (
                <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#EDEBE9] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#323130]">
                  QA Brief
                </span>
              )}
              <span className="truncate text-[#323130]">
                {isOnboarding
                  ? activeSlide.instruction
                  : 'Inspect layout, copy, KPIs, and charts against Speaker Notes below.'}
              </span>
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
        <aside className="flex w-44 shrink-0 flex-col border-r border-[#E1DFDD] bg-[#FAF9F8]">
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
                const slideIsOnboarding = Boolean(
                  slide.isOnboarding || slide.id.startsWith('onboard-')
                );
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
                          const showOnboardHint =
                            slideIsOnboarding &&
                            slide.status === 'pending' &&
                            el.interactive &&
                            !el.resolved;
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
                                  ? 'bg-[#323130]/20'
                                  : el.kind === 'placeholder'
                                    ? 'border border-dashed border-[#A19F9D] bg-[#F3F2F1]'
                                    : showOnboardHint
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

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#EDEBE9]">
          <div
            ref={stageRef}
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setSelectedElementId(null);
              }
            }}
            className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-3"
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
                  Executive slide decks awaiting layout polish, chart verification, or copy QA will
                  appear here automatically.
                </p>
              </div>
            ) : (
              <div
                ref={canvasRef}
                onClick={(e) => {
                  if (e.target === e.currentTarget) {
                    setSelectedElementId(null);
                  }
                }}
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

                {dragSession && dragSession.hasDragged && (
                  <>
                    {isOnboarding &&
                      draggedElement &&
                      typeof draggedElement.targetX === 'number' &&
                      typeof draggedElement.targetY === 'number' && (
                        <div
                          style={{
                            left: toPctX(draggedElement.targetX),
                            top: toPctY(draggedElement.targetY),
                            width: toPctX(draggedElement.width),
                            height: toPctY(draggedElement.height),
                          }}
                          className="pointer-events-none absolute z-10 rounded-[3px] border border-dashed border-[#E3008C]/50 bg-[#E3008C]/[0.04]"
                        />
                      )}
                    {dragSession.guideX !== null && (
                      <div
                        style={{ left: toPctX(dragSession.guideX) }}
                        className="pointer-events-none absolute top-0 bottom-0 z-30 border-l-[1.5px] border-dashed border-[#E3008C]"
                      />
                    )}
                    {dragSession.guideY !== null && (
                      <div
                        style={{ top: toPctY(dragSession.guideY) }}
                        className="pointer-events-none absolute right-0 left-0 z-30 border-t-[1.5px] border-dashed border-[#E3008C]"
                      />
                    )}
                  </>
                )}

                {activeSlide.elements.map((el) => {
                  const isDraggingThis =
                    dragSession?.taskId === activeSlide.id &&
                    dragSession.elementId === el.id &&
                    dragSession.hasDragged;
                  const basePos = getElementPosition(activeSlide, el);
                  const renderX = isDraggingThis ? dragSession.currentX : basePos.x;
                  const renderY = isDraggingThis ? dragSession.currentY : basePos.y;
                  const isSelected = selectedElementId === el.id;

                  const isOnboardingAlignHint =
                    isOnboarding &&
                    activeSlide.status === 'pending' &&
                    el.interactive &&
                    !el.resolved &&
                    el.issueKind === 'align_element';
                  const snappedOnboardBoth = Boolean(
                    isDraggingThis &&
                      dragSession?.snappedTargetX &&
                      dragSession?.snappedTargetY
                  );
                  const accent = el.accentColor ?? '#B7472A';
                  const isCompactCard = el.height <= 90;

                  if (el.kind === 'headline') {
                    return (
                      <div
                        key={el.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedElementId(el.id);
                        }}
                        style={{
                          left: toPctX(renderX),
                          top: toPctY(renderY),
                          width: toPctX(el.width),
                          height: toPctY(el.height),
                        }}
                        className={`absolute z-20 flex cursor-pointer flex-col justify-center rounded-[2px] border-b pb-[0.8%] px-[0.8%] transition-colors ${
                          isSelected
                            ? 'border-[#0078D4] bg-[#F0F6FC]/60 ring-1 ring-[#0078D4]'
                            : 'border-[#EDEBE9] hover:bg-[#FAF9F8]'
                        }`}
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
                          {el.bodyText}
                        </div>
                      </div>
                    );
                  }

                  if (el.kind === 'placeholder') {
                    return (
                      <button
                        key={el.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedElementId(el.id);
                        }}
                        style={{
                          left: toPctX(renderX),
                          top: toPctY(renderY),
                          width: toPctX(el.width),
                          height: toPctY(el.height),
                        }}
                        className={`absolute z-10 flex cursor-pointer flex-col items-center justify-center rounded-[4px] border-2 border-dashed p-[3%] text-center transition-colors ${
                          isSelected
                            ? 'border-[#0078D4] bg-[#F0F6FC]/70 ring-2 ring-[#0078D4]/20'
                            : 'border-[#C8C6C4] bg-[#FAF9F8] hover:border-[#8A8886] hover:bg-[#F3F2F1]'
                        }`}
                      >
                        <div className="mb-[2%] flex h-[26%] aspect-square items-center justify-center rounded-full bg-[#EDEBE9] text-[#605E5C]">
                          <BarChart3 className="h-[55%] w-[55%]" />
                        </div>
                        <div
                          className="font-semibold text-[#323130]"
                          style={{ fontSize: 'clamp(9px, 1.8cqw, 13.5px)' }}
                        >
                          {el.label}
                        </div>
                        <div
                          className="mt-[1%] text-[#605E5C]"
                          style={{ fontSize: 'clamp(7.5px, 1.35cqw, 11px)' }}
                        >
                          {el.bodyText}
                        </div>
                      </button>
                    );
                  }

                  const frameBorderClass = isOnboardingAlignHint
                    ? snappedOnboardBoth
                      ? 'border-[#E3008C] ring-2 ring-[#E3008C]/25'
                      : 'border-[#B7472A] shadow-[0_4px_14px_rgba(183,71,42,0.18)]'
                    : isSelected
                      ? 'border-[#0078D4] ring-2 ring-[#0078D4]/20 shadow-[0_3px_12px_rgba(0,120,212,0.14)]'
                      : 'border-[#E1DFDD] hover:border-[#A19F9D]';

                  return (
                    <div
                      key={el.id}
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedElementId(el.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          e.stopPropagation();
                          setSelectedElementId(el.id);
                        }
                      }}
                      onPointerDown={(e) => handleElementPointerDown(e, el)}
                      onPointerMove={(e) => handleElementPointerMove(e, el)}
                      onPointerUp={(e) => handleElementPointerUp(e, el)}
                      onPointerCancel={(e) => handleElementPointerCancel(e, el)}
                      style={{
                        left: toPctX(renderX),
                        top: toPctY(renderY),
                        width: toPctX(el.width),
                        height: toPctY(el.height),
                        touchAction: activeSlide.status === 'pending' ? 'none' : undefined,
                      }}
                      className={`absolute flex flex-col rounded-[4px] border bg-[#FAF9F8] transition-shadow ${frameBorderClass} ${
                        isDraggingThis
                          ? 'z-30 cursor-grabbing shadow-md'
                          : isSelected
                            ? 'z-20 cursor-grab'
                            : activeSlide.status === 'pending'
                              ? 'z-10 cursor-grab'
                              : 'z-10'
                      }`}
                    >
                      <div
                        className="h-[3.5px] w-full shrink-0 rounded-t-[3px]"
                        style={{ backgroundColor: accent }}
                      />

                      {(isSelected || isOnboardingAlignHint) && (
                        <>
                          <span
                            className={`pointer-events-none absolute -top-[4px] -left-[4px] h-[7px] w-[7px] border bg-white ${
                              isOnboardingAlignHint
                                ? snappedOnboardBoth
                                  ? 'border-[#E3008C]'
                                  : 'border-[#B7472A]'
                                : 'border-[#0078D4]'
                            }`}
                          />
                          <span
                            className={`pointer-events-none absolute -top-[4px] -right-[4px] h-[7px] w-[7px] border bg-white ${
                              isOnboardingAlignHint
                                ? snappedOnboardBoth
                                  ? 'border-[#E3008C]'
                                  : 'border-[#B7472A]'
                                : 'border-[#0078D4]'
                            }`}
                          />
                          <span
                            className={`pointer-events-none absolute -bottom-[4px] -left-[4px] h-[7px] w-[7px] border bg-white ${
                              isOnboardingAlignHint
                                ? snappedOnboardBoth
                                  ? 'border-[#E3008C]'
                                  : 'border-[#B7472A]'
                                : 'border-[#0078D4]'
                            }`}
                          />
                          <span
                            className={`pointer-events-none absolute -right-[4px] -bottom-[4px] h-[7px] w-[7px] border bg-white ${
                              isOnboardingAlignHint
                                ? snappedOnboardBoth
                                  ? 'border-[#E3008C]'
                                  : 'border-[#B7472A]'
                                : 'border-[#0078D4]'
                            }`}
                          />
                        </>
                      )}

                      {isOnboardingAlignHint && (
                        <div
                          className={`pointer-events-none absolute -top-[19px] right-1 inline-flex items-center gap-1 rounded-xs px-1.5 py-0.5 text-[9.5px] font-semibold text-white shadow-xs ${
                            snappedOnboardBoth ? 'bg-[#E3008C]' : 'bg-[#B7472A]'
                          }`}
                        >
                          <Move className="h-2.5 w-2.5" />
                          {snappedOnboardBoth ? 'Snapped' : 'Drag to align'}
                        </div>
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
                              style={{
                                fontSize: 'clamp(8px, 1.65cqw, 12.5px)',
                                lineHeight: 1.2,
                              }}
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

          {activeSlide && (
            <div className="shrink-0 border-t border-[#D2D0CE] bg-white px-3.5 py-2">
              <div className="flex items-center justify-between gap-2 text-[10.5px] font-semibold tracking-wide text-[#605E5C] uppercase">
                <span className="inline-flex items-center gap-1">
                  <FileText className="h-3 w-3 text-[#B7472A]" />
                  Speaker Notes · {activeSlide.presenter}
                </span>
                <span className="font-normal normal-case text-[#8A8886]">
                  Slide {activeSlide.slideNumber} — {activeSlide.slideTitle}
                </span>
              </div>
              <p className="mt-0.5 text-[11.5px] leading-snug text-[#201F1E] select-text">
                {activeSlide.presenterNotes || activeSlide.instruction}
              </p>
            </div>
          )}
        </div>

        {activeSlide && (
          <aside className="flex w-64 shrink-0 flex-col border-l border-[#E1DFDD] bg-white">
            <div className="flex h-8 shrink-0 items-center justify-between border-b border-[#EDEBE9] px-3">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[#B7472A]" />
                <span className="text-[12px] font-semibold text-[#201F1E]">Slide QA Inspector</span>
              </div>
              <span className="rounded bg-[#F3F2F1] px-1.5 py-0.5 text-[10px] font-semibold text-[#605E5C] tabular-nums">
                {fixedCount}/{totalIssues} fixed
              </span>
            </div>

            {inspectorFeedback && (
              <div
                className={`mx-2.5 mt-2 flex items-start gap-1.5 rounded border px-2 py-1.5 text-[11px] font-medium ${
                  inspectorFeedback.tone === 'success'
                    ? 'border-[#B4E0B2] bg-[#DFF6DD] text-[#107C41]'
                    : 'border-[#F1C1C9] bg-[#FDE7E9] text-[#A4262C]'
                }`}
              >
                {inspectorFeedback.tone === 'success' ? (
                  <Check className="mt-0.5 h-3 w-3 shrink-0" />
                ) : (
                  <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
                )}
                <span>{inspectorFeedback.message}</span>
              </div>
            )}

            <div className="flex-1 space-y-3 overflow-y-auto p-3">
              {activeSlide.status !== 'pending' ? (
                <div className="rounded border border-[#E1DFDD] bg-[#FAF9F8] p-3 text-[11.5px] text-[#605E5C]">
                  {activeSlide.status === 'completed' ? (
                    <>
                      <div className="font-semibold text-[#107C41]">Deck Signed Off</div>
                      <p className="mt-1">
                        {activeSlide.mistakes === 0
                          ? 'Zero QA mistakes — Clean QA bonus awarded.'
                          : `Completed with ${activeSlide.mistakes} QA ${activeSlide.mistakes === 1 ? 'mistake' : 'mistakes'}.`}
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="font-semibold text-[#A4262C]">SLA Missed</div>
                      <p className="mt-1">This slide missed its lock deadline.</p>
                    </>
                  )}
                </div>
              ) : !selectedElement ? (
                <div className="space-y-2.5 text-[11.5px] text-[#605E5C]">
                  <div className="rounded border border-[#E1DFDD] bg-[#FAF9F8] p-2.5">
                    <div className="font-semibold text-[#201F1E]">
                      {isOnboarding ? 'Day 1 Guided Check' : `${remainingIssues} ${remainingIssues === 1 ? 'issue' : 'issues'} to resolve`}
                    </div>
                    <p className="mt-1 leading-relaxed">
                      {isOnboarding
                        ? 'Drag the offset KPI card until the pink Smart Guides snap it in line with the row.'
                        : 'Compare every element against Speaker Notes. Click any element to proofread copy, update KPI figures, or swap charts. Drag crooked cards to snap onto sibling guides.'}
                    </p>
                  </div>
                  {!isOnboarding && (
                    <div className="rounded border border-[#EDEBE9] bg-white p-2.5 text-[11px] space-y-1">
                      <div className="font-semibold text-[#323130]">QA Standards</div>
                      <div>• False flags & wrong edits incur KPI penalties</div>
                      <div>• Zero mistakes earns +45 pts Clean QA bonus</div>
                      {!allowTypoSuggestions && (
                        <div className="font-medium text-[#B7472A]">
                          • Senior mode: type exact spelling fixes
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div className="rounded border border-[#E1DFDD] bg-[#FAF9F8] px-2.5 py-2">
                    <div className="flex items-center justify-between gap-1">
                      <span className="rounded bg-[#EDEBE9] px-1.5 py-0.5 text-[10px] font-semibold text-[#323130]">
                        {elementKindLabel(selectedElement.kind)}
                      </span>
                      {(selectedElement.kind === 'kpi_card' || selectedElement.kind === 'chart') && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] text-[#605E5C]">
                          <Move className="h-2.5 w-2.5" />
                          Drag on canvas
                        </span>
                      )}
                    </div>
                    <div className="mt-1 truncate text-[12px] font-semibold text-[#201F1E]">
                      {selectedElement.label}
                    </div>
                  </div>

                  {selectedElement.kind !== 'placeholder' && (
                    <div className="space-y-1.5 border-t border-[#EDEBE9] pt-2.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#323130]">
                        <SpellCheck2 className="h-3.5 w-3.5 text-[#B7472A]" />
                        <span>Copy Proofread</span>
                      </div>
                      <p className="text-[10.5px] text-[#605E5C]">
                        Click a misspelled word to flag &amp; fix it.
                      </p>
                      <div className="flex flex-wrap gap-1 rounded border border-[#E1DFDD] bg-[#FAF9F8] p-2">
                        {selectedElement.bodyText.split(/\s+/).map((token, idx) => {
                          const clickable = isWordClickable(token);
                          const clean = extractCleanWord(token);
                          const isFlagged =
                            selectedTypoUnlocked &&
                            unlockedTypo?.word.toLowerCase() === clean.toLowerCase();
                          if (!clickable) {
                            return (
                              <span
                                key={`${token}-${idx}`}
                                className="px-0.5 py-0.5 text-[11.5px] text-[#605E5C]"
                              >
                                {token}
                              </span>
                            );
                          }
                          return (
                            <button
                              key={`${token}-${idx}`}
                              type="button"
                              onClick={() => handleFlagWord(selectedElement, token)}
                              className={`cursor-pointer rounded px-1.5 py-0.5 text-[11.5px] font-medium transition-colors ${
                                isFlagged
                                  ? 'bg-[#FCECE8] text-[#9A341C] ring-1 ring-[#B7472A]'
                                  : 'bg-white text-[#201F1E] border border-[#E1DFDD] hover:border-[#0078D4] hover:bg-[#F0F6FC]'
                              }`}
                            >
                              {token}
                            </button>
                          );
                        })}
                      </div>

                      {selectedTypoUnlocked && (
                        <div className="rounded border border-[#F0C6BA] bg-[#FFF8F6] p-2 space-y-2">
                          <div className="text-[10.5px] font-semibold text-[#9A341C]">
                            Replace &ldquo;{unlockedTypo?.word}&rdquo;
                          </div>

                          {allowTypoSuggestions &&
                            selectedElement.typoSuggestions &&
                            selectedElement.typoSuggestions.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {selectedElement.typoSuggestions.map((suggestion) => (
                                  <button
                                    key={suggestion}
                                    type="button"
                                    onClick={() =>
                                      handleSubmitTypoFix(selectedElement, suggestion)
                                    }
                                    className="cursor-pointer rounded border border-[#D2D0CE] bg-white px-2 py-0.5 text-[11px] font-medium text-[#201F1E] hover:border-[#B7472A] hover:bg-[#FCECE8] hover:text-[#9A341C]"
                                  >
                                    {suggestion}
                                  </button>
                                ))}
                              </div>
                            )}

                          <form
                            onSubmit={(e) => handleTypoFormSubmit(e, selectedElement)}
                            className="flex items-center gap-1"
                          >
                            <input
                              ref={typoInputRef}
                              type="text"
                              value={typoDraft}
                              onChange={(e) => setTypoDraft(e.target.value)}
                              placeholder="Type exact spelling..."
                              className="h-7 min-w-0 flex-1 rounded-xs border border-[#8A8886] bg-white px-2 text-[11.5px] text-[#201F1E] outline-none focus:border-[#B7472A]"
                            />
                            <button
                              type="submit"
                              className="h-7 shrink-0 cursor-pointer rounded-xs bg-[#B7472A] px-2 text-[11px] font-semibold text-white hover:bg-[#9C3B22]"
                            >
                              Fix
                            </button>
                          </form>
                        </div>
                      )}
                    </div>
                  )}

                  {selectedElement.kind === 'kpi_card' && (
                    <div className="space-y-1.5 border-t border-[#EDEBE9] pt-2.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#323130]">
                        <Hash className="h-3.5 w-3.5 text-[#0078D4]" />
                        <span>KPI Figure Verification</span>
                      </div>
                      <div className="text-[10.5px] text-[#605E5C]">
                        Current:{' '}
                        <span className="font-semibold text-[#201F1E]">
                          {selectedElement.bodyText}
                        </span>
                      </div>
                      <form
                        onSubmit={(e) => handleDataFormSubmit(e, selectedElement)}
                        className="flex items-center gap-1"
                      >
                        <input
                          type="text"
                          value={dataDraft}
                          onChange={(e) => setDataDraft(e.target.value)}
                          placeholder="Verified figure from Notes..."
                          className="h-7 min-w-0 flex-1 rounded-xs border border-[#8A8886] bg-white px-2 text-[11.5px] text-[#201F1E] outline-none focus:border-[#0078D4]"
                        />
                        <button
                          type="submit"
                          className="h-7 shrink-0 cursor-pointer rounded-xs bg-[#0078D4] px-2 text-[11px] font-semibold text-white hover:bg-[#106EBE]"
                        >
                          Update
                        </button>
                      </form>
                    </div>
                  )}

                  {inspectorChartOptions && (
                    <div className="space-y-2 border-t border-[#EDEBE9] pt-2.5">
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#323130]">
                          <BarChart3 className="h-3.5 w-3.5 text-[#B7472A]" />
                          <span>
                            {selectedElement.kind === 'placeholder'
                              ? 'Insert Chart'
                              : 'Chart Visual'}
                          </span>
                        </div>
                        <span className="text-[10px] text-[#605E5C]">Verify data</span>
                      </div>
                      <div className="space-y-1.5">
                        {inspectorChartOptions.options.map((opt) => {
                          const isCurrentOnSlide =
                            selectedElement.kind === 'chart' &&
                            selectedElement.label === opt.label &&
                            selectedElement.bodyText === opt.subtitle;
                          const isHealthyCurrent =
                            inspectorChartOptions.isHealthyList && isCurrentOnSlide;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                handlePickChartOption(selectedElement, opt, isHealthyCurrent)
                              }
                              className={`group flex w-full cursor-pointer flex-col rounded border p-1.5 text-left transition-colors ${
                                isCurrentOnSlide
                                  ? 'border-[#0078D4] bg-[#F0F6FC]/50'
                                  : 'border-[#E1DFDD] bg-white hover:border-[#B7472A] hover:bg-[#FFF8F6]'
                              }`}
                            >
                              <div className="mb-1 h-14 w-full rounded-xs border border-[#EDEBE9] bg-[#FAF9F8] px-1 py-0.5">
                                <SlideChartSvg visual={opt.visual} compact />
                              </div>
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[11.5px] font-semibold text-[#201F1E] group-hover:text-[#B7472A]">
                                  {opt.label}
                                </span>
                                {isCurrentOnSlide && (
                                  <span className="shrink-0 rounded bg-[#E8F3FC] px-1 py-0.25 text-[9.5px] font-semibold text-[#005A9E]">
                                    On Slide
                                  </span>
                                )}
                              </div>
                              <span className="mt-0.5 text-[10px] leading-snug text-[#605E5C]">
                                {opt.subtitle}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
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
