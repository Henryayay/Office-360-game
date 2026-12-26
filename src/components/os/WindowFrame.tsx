import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { Minus, Square, Copy, X } from 'lucide-react';
import { APP_REGISTRY, type AppId } from '../../domain/types';
import { useDesktopStore } from '../../store/desktopStore';
import { AppIcon } from './AppIcon';

interface WindowFrameProps {
  app: AppId;
  children: ReactNode;
}

const TASKBAR_HEIGHT = 48;
const EDGE_MARGIN_X = 8;
const EDGE_MARGIN_Y = 4;

function readViewportSize(): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return { width: 1280, height: 720 };
  }
  return {
    width: document.documentElement.clientWidth || window.innerWidth,
    height: document.documentElement.clientHeight || window.innerHeight,
  };
}

export function WindowFrame({ app, children }: WindowFrameProps) {
  const windowState = useDesktopStore((s) => s.windows[app]);
  const focusedApp = useDesktopStore((s) => s.focusedApp);
  const focusApp = useDesktopStore((s) => s.focusApp);
  const minimizeApp = useDesktopStore((s) => s.minimizeApp);
  const toggleMaximizeApp = useDesktopStore((s) => s.toggleMaximizeApp);
  const closeApp = useDesktopStore((s) => s.closeApp);
  const moveWindow = useDesktopStore((s) => s.moveWindow);
  const resizeWindow = useDesktopStore((s) => s.resizeWindow);
  const [viewport, setViewport] = useState(readViewportSize);

  useEffect(() => {
    const onResize = () => setViewport(readViewportSize());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const dragOriginRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const resizeOriginRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originW: number;
    originH: number;
  } | null>(null);

  if (!windowState.isOpen) {
    return null;
  }

  const meta = APP_REGISTRY[app];
  const isFocused = focusedApp === app;

  const viewportW = viewport.width;
  const viewportH = viewport.height;
  const usableH = Math.max(280, viewportH - TASKBAR_HEIGHT);

  const clampedWidth = Math.min(windowState.width, Math.max(360, viewportW - EDGE_MARGIN_X * 2));
  const clampedHeight = Math.min(
    windowState.height,
    Math.max(280, usableH - EDGE_MARGIN_Y * 2)
  );
  const maxX = Math.max(EDGE_MARGIN_X, viewportW - clampedWidth - EDGE_MARGIN_X);
  const maxY = Math.max(EDGE_MARGIN_Y, usableH - clampedHeight - EDGE_MARGIN_Y);
  const clampedX = Math.max(EDGE_MARGIN_X, Math.min(windowState.x, maxX));
  const clampedY = Math.max(EDGE_MARGIN_Y, Math.min(windowState.y, maxY));

  const handleWindowPointerDown = () => {
    if (!isFocused) {
      focusApp(app);
    }
  };

  const handleTitlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || windowState.isMaximized) {
      return;
    }
    const target = e.target as HTMLElement;
    if (target.closest('button')) {
      return;
    }
    focusApp(app);
    dragOriginRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: clampedX,
      originY: clampedY,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleTitlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragOriginRef.current;
    if (!drag || drag.pointerId !== e.pointerId) {
      return;
    }
    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    const live = readViewportSize();
    const liveUsableH = Math.max(280, live.height - TASKBAR_HEIGHT);
    const nextMaxX = Math.max(EDGE_MARGIN_X, live.width - clampedWidth - EDGE_MARGIN_X);
    const nextMaxY = Math.max(EDGE_MARGIN_Y, liveUsableH - clampedHeight - EDGE_MARGIN_Y);
    const nextX = Math.max(EDGE_MARGIN_X, Math.min(drag.originX + dx, nextMaxX));
    const nextY = Math.max(EDGE_MARGIN_Y, Math.min(drag.originY + dy, nextMaxY));
    moveWindow(app, nextX, nextY);
  };

  const handleTitlePointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragOriginRef.current;
    if (!drag || drag.pointerId !== e.pointerId) {
      return;
    }
    dragOriginRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleResizePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || windowState.isMaximized) {
      return;
    }
    e.stopPropagation();
    focusApp(app);
    resizeOriginRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originW: clampedWidth,
      originH: clampedHeight,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleResizePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const res = resizeOriginRef.current;
    if (!res || res.pointerId !== e.pointerId) {
      return;
    }
    const maxW = Math.max(360, window.innerWidth - Math.max(0, clampedX) - 8);
    const maxH = Math.max(280, window.innerHeight - TASKBAR_HEIGHT - clampedY - 8);
    const nextW = Math.min(maxW, Math.max(360, res.originW + (e.clientX - res.startClientX)));
    const nextH = Math.min(maxH, Math.max(280, res.originH + (e.clientY - res.startClientY)));
    resizeWindow(app, nextW, nextH);
  };

  const handleResizePointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const res = resizeOriginRef.current;
    if (!res || res.pointerId !== e.pointerId) {
      return;
    }
    resizeOriginRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <section
      aria-label={meta.title}
      onPointerDown={handleWindowPointerDown}
      style={
        windowState.isMaximized
          ? {
              zIndex: windowState.zIndex,
              top: 0,
              left: 0,
              right: 0,
              bottom: TASKBAR_HEIGHT,
            }
          : {
              zIndex: windowState.zIndex,
              left: clampedX,
              top: clampedY,
              width: clampedWidth,
              height: clampedHeight,
            }
      }
      className={`fixed flex flex-col overflow-hidden bg-white transition-shadow duration-150 ${
        windowState.isMinimized ? 'hidden' : ''
      } ${
        windowState.isMaximized
          ? 'rounded-none border-0'
          : isFocused
            ? 'rounded-lg border border-[#0078D4]/45 ring-1 ring-[#0078D4]/15 win11-window-shadow'
            : 'rounded-lg border border-[#D1D5DB] win11-window-shadow-inactive'
      }`}
    >
      <div
        onPointerDown={handleTitlePointerDown}
        onPointerMove={handleTitlePointerMove}
        onPointerUp={handleTitlePointerEnd}
        onPointerCancel={handleTitlePointerEnd}
        onDoubleClick={() => toggleMaximizeApp(app)}
        className={`group/titlebar flex h-9 shrink-0 select-none items-center justify-between border-b border-slate-200/90 pl-3 pr-0 ${
          isFocused ? 'bg-[#F3F4F6] text-slate-900' : 'bg-[#EAECEF] text-slate-600'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <AppIcon app={app} size={16} className="shrink-0" />
          <span className="truncate text-xs font-semibold tracking-tight">{meta.title}</span>
          <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 opacity-0 transition-opacity duration-150 group-hover/titlebar:opacity-100">
            Ctrl+{meta.shortcutKey}
          </span>
        </div>

        <div className="flex h-full items-stretch">
          <button
            type="button"
            aria-label={`Minimize ${meta.title}`}
            onClick={(e) => {
              e.stopPropagation();
              minimizeApp(app);
            }}
            className="flex h-full w-11 items-center justify-center text-slate-600 transition-colors hover:bg-slate-200/90 hover:text-slate-900"
          >
            <Minus className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            aria-label={
              windowState.isMaximized ? `Restore ${meta.title}` : `Maximize ${meta.title}`
            }
            onClick={(e) => {
              e.stopPropagation();
              toggleMaximizeApp(app);
            }}
            className="flex h-full w-11 items-center justify-center text-slate-600 transition-colors hover:bg-slate-200/90 hover:text-slate-900"
          >
            {windowState.isMaximized ? (
              <Copy className="h-3 w-3" strokeWidth={1.75} />
            ) : (
              <Square className="h-3 w-3" strokeWidth={1.75} />
            )}
          </button>
          <button
            type="button"
            aria-label={`Close ${meta.title}`}
            onClick={(e) => {
              e.stopPropagation();
              closeApp(app);
            }}
            className="flex h-full w-11 items-center justify-center text-slate-600 transition-colors hover:bg-[#C42B1C] hover:text-white"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-white">
        {children}
      </div>

      {!windowState.isMaximized && (
        <div
          aria-hidden="true"
          onPointerDown={handleResizePointerDown}
          onPointerMove={handleResizePointerMove}
          onPointerUp={handleResizePointerEnd}
          onPointerCancel={handleResizePointerEnd}
          className="absolute right-0 bottom-0 z-20 flex h-4 w-4 cursor-nwse-resize items-end justify-end p-0.5 text-slate-400/80 hover:text-slate-600"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <path d="M9 1L1 9M9 5L5 9" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          </svg>
        </div>
      )}
    </section>
  );
}
