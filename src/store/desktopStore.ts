import { create } from 'zustand';
import {
  APP_ORDER,
  APP_REGISTRY,
  DIFFICULTY_CONFIG,
  type AppId,
  type DifficultyId,
  type ToastNotice,
} from '../domain/types';
import { DEFAULT_NOTEPAD_TEXT, getOnboardingNotepadText } from '../engine/contentBank';

export interface WindowState {
  app: AppId;
  isOpen: boolean;
  isMinimized: boolean;
  isMaximized: boolean;
  zIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PushToastInput {
  id?: string;
  app: AppId | 'system';
  title: string;
  body: string;
  createdAtMs?: number;
  urgency: 'normal' | 'high';
}

export interface DesktopStoreState {
  windows: Record<AppId, WindowState>;
  focusedApp: AppId | null;
  topZIndex: number;
  muted: boolean;
  toasts: ToastNotice[];
  notepadText: string;
  focusApp: (app: AppId) => void;
  openApp: (app: AppId) => void;
  closeApp: (app: AppId) => void;
  minimizeApp: (app: AppId) => void;
  toggleMaximizeApp: (app: AppId) => void;
  moveWindow: (app: AppId, x: number, y: number) => void;
  resizeWindow: (app: AppId, width: number, height: number) => void;
  cycleFocusApp: () => void;
  toggleMuted: () => void;
  pushToast: (notice: PushToastInput) => void;
  dismissToast: (id: string) => void;
  setNotepadText: (text: string) => void;
  resetDesktopForShift: (difficulty: DifficultyId) => void;
}

const MIN_WINDOW_WIDTH = 360;
const MIN_WINDOW_HEIGHT = 280;
const MAX_TOASTS = 5;

function createDefaultWindows(openApps: readonly AppId[]): Record<AppId, WindowState> {
  const openSet = new Set(openApps);
  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 760;
  const usableH = Math.max(360, viewportH - 56);
  let z = 10;
  const entries = APP_ORDER.map((app): [AppId, WindowState] => {
    const meta = APP_REGISTRY[app];
    const isOpen = openSet.has(app);
    z += 1;
    const width = Math.min(meta.defaultSize.width, Math.max(MIN_WINDOW_WIDTH, viewportW - 24));
    const height = Math.min(meta.defaultSize.height, Math.max(MIN_WINDOW_HEIGHT, usableH - 16));
    const x = Math.max(12, Math.min(meta.defaultPos.x, Math.max(12, viewportW - width - 12)));
    const y = Math.max(8, Math.min(meta.defaultPos.y, Math.max(8, usableH - height - 8)));
    return [
      app,
      {
        app,
        isOpen,
        isMinimized: false,
        isMaximized: false,
        zIndex: z,
        x,
        y,
        width,
        height,
      },
    ];
  });
  return Object.fromEntries(entries) as Record<AppId, WindowState>;
}

function findNextVisibleFocusedApp(
  windows: Record<AppId, WindowState>,
  exclude?: AppId
): AppId | null {
  let best: WindowState | null = null;
  for (const app of APP_ORDER) {
    if (app === exclude) {
      continue;
    }
    const win = windows[app];
    if (win.isOpen && !win.isMinimized) {
      if (!best || win.zIndex > best.zIndex) {
        best = win;
      }
    }
  }
  return best ? best.app : null;
}

let toastSequence = 1;

export const useDesktopStore = create<DesktopStoreState>((set) => ({
  windows: createDefaultWindows(['mail']),
  focusedApp: 'mail',
  topZIndex: 20,
  muted: false,
  toasts: [],
  notepadText: getOnboardingNotepadText(),

  focusApp: (app) =>
    set((state) => {
      const nextZ = state.topZIndex + 1;
      return {
        topZIndex: nextZ,
        focusedApp: app,
        windows: {
          ...state.windows,
          [app]: {
            ...state.windows[app],
            isOpen: true,
            isMinimized: false,
            zIndex: nextZ,
          },
        },
      };
    }),

  openApp: (app) =>
    set((state) => {
      const nextZ = state.topZIndex + 1;
      return {
        topZIndex: nextZ,
        focusedApp: app,
        windows: {
          ...state.windows,
          [app]: {
            ...state.windows[app],
            isOpen: true,
            isMinimized: false,
            zIndex: nextZ,
          },
        },
      };
    }),

  closeApp: (app) =>
    set((state) => {
      const updatedWindows: Record<AppId, WindowState> = {
        ...state.windows,
        [app]: {
          ...state.windows[app],
          isOpen: false,
          isMinimized: false,
        },
      };
      return {
        windows: updatedWindows,
        focusedApp:
          state.focusedApp === app
            ? findNextVisibleFocusedApp(updatedWindows, app)
            : state.focusedApp,
      };
    }),

  minimizeApp: (app) =>
    set((state) => {
      const updatedWindows: Record<AppId, WindowState> = {
        ...state.windows,
        [app]: {
          ...state.windows[app],
          isMinimized: true,
        },
      };
      return {
        windows: updatedWindows,
        focusedApp:
          state.focusedApp === app
            ? findNextVisibleFocusedApp(updatedWindows, app)
            : state.focusedApp,
      };
    }),

  toggleMaximizeApp: (app) =>
    set((state) => {
      const nextZ = state.topZIndex + 1;
      const current = state.windows[app];
      return {
        topZIndex: nextZ,
        focusedApp: app,
        windows: {
          ...state.windows,
          [app]: {
            ...current,
            isOpen: true,
            isMinimized: false,
            isMaximized: !current.isMaximized,
            zIndex: nextZ,
          },
        },
      };
    }),

  moveWindow: (app, x, y) =>
    set((state) => ({
      windows: {
        ...state.windows,
        [app]: {
          ...state.windows[app],
          x: Math.round(x),
          y: Math.max(0, Math.round(y)),
        },
      },
    })),

  resizeWindow: (app, width, height) =>
    set((state) => ({
      windows: {
        ...state.windows,
        [app]: {
          ...state.windows[app],
          width: Math.max(MIN_WINDOW_WIDTH, Math.round(width)),
          height: Math.max(MIN_WINDOW_HEIGHT, Math.round(height)),
        },
      },
    })),

  cycleFocusApp: () =>
    set((state) => {
      const openApps = APP_ORDER.filter((app) => state.windows[app].isOpen);
      const cyclePool = openApps.length > 0 ? openApps : APP_ORDER;
      const currentIdx = state.focusedApp ? cyclePool.indexOf(state.focusedApp) : -1;
      const nextApp = cyclePool[(currentIdx + 1) % cyclePool.length]!;
      const nextZ = state.topZIndex + 1;
      return {
        topZIndex: nextZ,
        focusedApp: nextApp,
        windows: {
          ...state.windows,
          [nextApp]: {
            ...state.windows[nextApp],
            isOpen: true,
            isMinimized: false,
            zIndex: nextZ,
          },
        },
      };
    }),

  toggleMuted: () => set((state) => ({ muted: !state.muted })),

  pushToast: (notice) =>
    set((state) => {
      const id = notice.id ?? `toast-${toastSequence++}`;
      const createdAtMs = notice.createdAtMs ?? Date.now();
      const nextToast: ToastNotice = {
        id,
        app: notice.app,
        title: notice.title,
        body: notice.body,
        createdAtMs,
        urgency: notice.urgency,
      };
      const nextList = [...state.toasts, nextToast];
      return {
        toasts: nextList.slice(-MAX_TOASTS),
      };
    }),

  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),

  setNotepadText: (text) => set({ notepadText: text }),

  resetDesktopForShift: (difficulty) => {
    const hasOnboarding = DIFFICULTY_CONFIG[difficulty].hasOnboarding;
    const initialOpen: AppId[] = hasOnboarding ? ['notepad', 'mail'] : ['mail'];
    const windows = createDefaultWindows(initialOpen);
    windows.mail.zIndex = 25;
    if (hasOnboarding) {
      windows.notepad.zIndex = 24;
    }
    set({
      windows,
      focusedApp: 'mail',
      topZIndex: 25,
      toasts: [],
      notepadText: hasOnboarding ? getOnboardingNotepadText() : DEFAULT_NOTEPAD_TEXT,
    });
  },
}));
