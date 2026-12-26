import { useEffect } from 'react';
import { APP_ORDER, APP_REGISTRY, type AppId, type TaskAppId } from '../../domain/types';
import { getUnreadCounts } from '../../engine/simulation';
import { playSubtleClick } from '../../audio/osSounds';
import { useDesktopStore } from '../../store/desktopStore';
import { useGameStore } from '../../store/gameStore';
import { CalendarApp } from '../apps/CalendarApp';
import { ChatApp } from '../apps/ChatApp';
import { MailApp } from '../apps/MailApp';
import { NotepadApp } from '../apps/NotepadApp';
import { SheetsApp } from '../apps/SheetsApp';
import { SlidesApp } from '../apps/SlidesApp';
import { WorkHubPopover } from '../apps/WorkHubPopover';
import { AppIcon } from './AppIcon';
import { ShiftEndOverlay } from './ShiftEndOverlay';
import { SurpriseEventBanner } from './SurpriseEventBanner';
import { Taskbar } from './Taskbar';
import { ToastStack } from './ToastStack';
import { WindowFrame } from './WindowFrame';
import { WindowsUpdateDialog } from './WindowsUpdateDialog';

function isTaskApp(app: AppId): app is TaskAppId {
  return (
    app === 'mail' ||
    app === 'sheets' ||
    app === 'calendar' ||
    app === 'chat' ||
    app === 'slides'
  );
}

export function DesktopShell() {
  const phase = useGameStore((s) => s.sim.phase);
  const sim = useGameStore((s) => s.sim);
  const openApp = useDesktopStore((s) => s.openApp);

  useEffect(() => {
    if (phase !== 'active') {
      return;
    }
    let lastTimestamp = performance.now();
    const intervalId = window.setInterval(() => {
      const now = performance.now();
      const dtSec = Math.min(0.25, Math.max(0, (now - lastTimestamp) / 1000));
      lastTimestamp = now;
      if (dtSec > 0) {
        useGameStore.getState().stepTick(dtSec);
      }
    }, 100);

    return () => window.clearInterval(intervalId);
  }, [phase]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (useGameStore.getState().sim.phase !== 'active') {
        return;
      }

      if (e.ctrlKey && !e.altKey && !e.metaKey) {
        const keyIndex = Number(e.key) - 1;
        if (Number.isInteger(keyIndex) && keyIndex >= 0 && keyIndex < APP_ORDER.length) {
          const targetApp = APP_ORDER[keyIndex];
          if (targetApp) {
            e.preventDefault();
            useDesktopStore.getState().openApp(targetApp);
          }
          return;
        }
      }

      if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'Tab' || e.key.toLowerCase() === 'q')) {
        e.preventDefault();
        useDesktopStore.getState().cycleFocusApp();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const unreadCounts = getUnreadCounts(sim);

  return (
    <div className="win11-wallpaper relative h-screen w-screen overflow-hidden select-none">
      <nav
        aria-label="Desktop shortcuts"
        className="absolute top-2.5 bottom-14 left-3 z-[1] flex flex-col flex-wrap content-start gap-1"
      >
        {APP_ORDER.map((app) => {
          const meta = APP_REGISTRY[app];
          const unread = isTaskApp(app) ? unreadCounts[app] : 0;
          return (
            <button
              key={app}
              type="button"
              onClick={() => {
                playSubtleClick();
                openApp(app);
              }}
              onDoubleClick={() => openApp(app)}
              title={`${meta.title} (Ctrl+${meta.shortcutKey})`}
              className="group relative flex w-20 flex-col items-center gap-1 rounded-md border border-transparent px-1.5 py-1.5 text-center transition-colors hover:border-white/50 hover:bg-white/35 focus-visible:bg-white/40"
            >
              <div className="relative flex h-10 w-10 items-center justify-center rounded-lg bg-white/80 shadow-xs ring-1 ring-slate-300/60 transition-transform duration-150 group-hover:scale-[1.03]">
                <AppIcon app={app} size={24} />
                {unread > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C42B1C] px-1 text-[10px] font-semibold leading-none text-white shadow-xs">
                    {unread}
                  </span>
                )}
              </div>
              <span className="max-w-full truncate rounded px-1 text-[11px] font-medium text-slate-900 drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]">
                {meta.title}
              </span>
            </button>
          );
        })}
      </nav>

      <WindowFrame app="mail">
        <MailApp />
      </WindowFrame>

      <WindowFrame app="sheets">
        <SheetsApp />
      </WindowFrame>

      <WindowFrame app="calendar">
        <CalendarApp />
      </WindowFrame>

      <WindowFrame app="chat">
        <ChatApp />
      </WindowFrame>

      <WindowFrame app="slides">
        <SlidesApp />
      </WindowFrame>

      <WindowFrame app="notepad">
        <NotepadApp />
      </WindowFrame>

      <WindowFrame app="workhub">
        <WorkHubPopover />
      </WindowFrame>

      <ToastStack />
      <SurpriseEventBanner />
      <WindowsUpdateDialog />
      <ShiftEndOverlay />
      <Taskbar />
    </div>
  );
}
