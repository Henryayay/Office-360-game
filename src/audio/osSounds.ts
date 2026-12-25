import type { SimulationEvent } from '../domain/types';
import { useDesktopStore } from '../store/desktopStore';

interface WebkitAudioWindow extends Window {
  webkitAudioContext?: typeof AudioContext;
}

let sharedContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }
  if (useDesktopStore.getState().muted) {
    return null;
  }
  try {
    if (!sharedContext) {
      const AudioCtor = window.AudioContext ?? (window as WebkitAudioWindow).webkitAudioContext;
      if (!AudioCtor) {
        return null;
      }
      sharedContext = new AudioCtor();
    }
    if (sharedContext.state === 'suspended') {
      void sharedContext.resume().catch(() => undefined);
    }
    return sharedContext;
  } catch {
    return null;
  }
}

function scheduleTone(
  ctx: AudioContext,
  frequency: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain: number,
  type: OscillatorType = 'sine'
): void {
  try {
    const now = ctx.currentTime + startOffsetSec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.015);
  } catch {
    return;
  }
}

export function playSubtleClick(): void {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  scheduleTone(ctx, 740, 0, 0.032, 0.022, 'sine');
}

function playNotificationChime(urgency: 'normal' | 'high'): void {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  if (urgency === 'high') {
    scheduleTone(ctx, 659.25, 0, 0.14, 0.04, 'sine');
    scheduleTone(ctx, 880, 0.1, 0.18, 0.042, 'sine');
    scheduleTone(ctx, 1046.5, 0.21, 0.22, 0.036, 'sine');
    return;
  }
  scheduleTone(ctx, 587.33, 0, 0.14, 0.032, 'sine');
  scheduleTone(ctx, 880, 0.11, 0.2, 0.03, 'sine');
}

function playCompletionTone(): void {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  scheduleTone(ctx, 698.46, 0, 0.08, 0.026, 'sine');
  scheduleTone(ctx, 932.33, 0.065, 0.12, 0.024, 'sine');
}

function playAlertTone(): void {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  scheduleTone(ctx, 440, 0, 0.15, 0.038, 'triangle');
  scheduleTone(ctx, 349.23, 0.13, 0.22, 0.036, 'triangle');
}

function playHazardPing(): void {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  scheduleTone(ctx, 523.25, 0, 0.16, 0.04, 'triangle');
  scheduleTone(ctx, 783.99, 0.14, 0.24, 0.038, 'triangle');
}

function playCalendarLineClearChime(linesCleared: number): void {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  scheduleTone(ctx, 587.33, 0, 0.11, 0.03, 'sine');
  scheduleTone(ctx, 739.99, 0.075, 0.13, 0.032, 'sine');
  scheduleTone(ctx, 880, 0.15, 0.2, 0.034, 'sine');
  if (linesCleared >= 2) {
    scheduleTone(ctx, 1174.66, 0.15, 0.24, 0.026, 'sine');
    scheduleTone(ctx, 1479.98, 0.22, 0.26, 0.022, 'sine');
  }
}

function playRewardChime(): void {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  scheduleTone(ctx, 783.99, 0, 0.1, 0.03, 'sine');
  scheduleTone(ctx, 1046.5, 0.085, 0.18, 0.032, 'sine');
}

function playSoftLowAlert(): void {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  scheduleTone(ctx, 329.63, 0, 0.14, 0.03, 'triangle');
  scheduleTone(ctx, 261.63, 0.12, 0.2, 0.028, 'triangle');
}

function playGentleSurpriseChime(): void {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  scheduleTone(ctx, 523.25, 0, 0.12, 0.026, 'sine');
  scheduleTone(ctx, 659.25, 0.09, 0.14, 0.028, 'sine');
  scheduleTone(ctx, 783.99, 0.18, 0.2, 0.024, 'sine');
}

export function handleSimulationAudio(events: SimulationEvent[]): void {
  if (events.length === 0 || useDesktopStore.getState().muted) {
    return;
  }

  for (const event of events) {
    if (event.kind === 'shift_ended') {
      if (event.outcome === 'clocked_out') {
        playNotificationChime('high');
      } else {
        playAlertTone();
      }
      return;
    }
  }

  for (const event of events) {
    if (event.kind === 'hazard_triggered') {
      playHazardPing();
      return;
    }
  }

  for (const event of events) {
    if (event.kind === 'calendar_lines_cleared') {
      playCalendarLineClearChime(event.linesCleared);
      return;
    }
  }

  for (const event of events) {
    if (event.kind === 'bounty_completed' || event.kind === 'phishing_caught') {
      playRewardChime();
      return;
    }
  }

  for (const event of events) {
    if (event.kind === 'phishing_failed') {
      playSoftLowAlert();
      return;
    }
  }

  for (const event of events) {
    if (event.kind === 'task_missed' || event.kind === 'hazard_expired') {
      playAlertTone();
      return;
    }
  }

  for (const event of events) {
    if (event.kind === 'surprise_triggered') {
      playGentleSurpriseChime();
      return;
    }
  }

  for (const event of events) {
    if (event.kind === 'surprise_resolved') {
      if (event.kpiDelta < 0) {
        playSoftLowAlert();
      } else {
        playCompletionTone();
      }
      return;
    }
  }

  for (const event of events) {
    if (event.kind === 'task_spawned') {
      playNotificationChime(event.urgency);
      return;
    }
  }

  for (const event of events) {
    if (
      event.kind === 'tool_earned' ||
      event.kind === 'tool_activated' ||
      event.kind === 'hazard_postponed' ||
      event.kind === 'task_completed' ||
      event.kind === 'onboarding_advanced'
    ) {
      playCompletionTone();
      return;
    }
  }
}
