import { useSyncExternalStore } from "react";

export interface PlayerClock {
  currentTime: number;
  duration: number;
}

const INITIAL_CLOCK: PlayerClock = { currentTime: 0, duration: 0 };
let clock = INITIAL_CLOCK;
const clockListeners = new Set<() => void>();
const seekListeners = new Set<(time: number) => void>();

function subscribeClock(listener: () => void) {
  clockListeners.add(listener);
  return () => clockListeners.delete(listener);
}

export function usePlayerClock<T>(selector: (value: PlayerClock) => T): T {
  return useSyncExternalStore(
    subscribeClock,
    () => selector(clock),
    () => selector(INITIAL_CLOCK),
  );
}

export function getPlayerClock(): PlayerClock {
  return clock;
}

export function updatePlayerClock(patch: Partial<PlayerClock>) {
  const next = { ...clock, ...patch };
  if (next.currentTime === clock.currentTime && next.duration === clock.duration) return;
  clock = next;
  clockListeners.forEach((listener) => listener());
}

export function resetPlayerClock() {
  updatePlayerClock({ currentTime: 0, duration: 0 });
}

export function subscribePlayerSeek(listener: (time: number) => void) {
  seekListeners.add(listener);
  return () => seekListeners.delete(listener);
}

export function emitPlayerSeek(time: number) {
  if (!Number.isFinite(time)) return;
  const target = Math.max(0, time);
  seekListeners.forEach((listener) => listener(target));
}
