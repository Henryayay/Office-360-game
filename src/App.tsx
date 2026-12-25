import { useEffect } from 'react';
import { handleSimulationAudio } from './audio/osSounds';
import { DesktopShell } from './components/os/DesktopShell';
import { LockScreen } from './components/os/LockScreen';
import { useGameStore } from './store/gameStore';

export function App() {
  const phase = useGameStore((s) => s.sim.phase);
  const setEventListener = useGameStore((s) => s.setEventListener);

  useEffect(() => {
    setEventListener(handleSimulationAudio);
    return () => setEventListener(null);
  }, [setEventListener]);

  if (phase === 'lockscreen') {
    return <LockScreen />;
  }

  return <DesktopShell />;
}
