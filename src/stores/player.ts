import { create } from "zustand";
import type { Quality, Track } from "@/lib/types";
import { emitPlayerSeek, getPlayerClock, resetPlayerClock } from "@/stores/player-clock";

export type RepeatMode = "off" | "all" | "one";

interface PlayerState {
  queue: Track[];
  originalQueue: Track[]; // for un-shuffle
  index: number;
  isPlaying: boolean;
  isBuffering: boolean;
  isExpanded: boolean;
  volume: number;
  muted: boolean;
  quality: Quality;
  shuffle: boolean;
  repeat: RepeatMode;
  playbackRate: number;
  sleepAt: number | null; // ms epoch
  accent: string | null; // css color derived from the current artwork

  playTrack: (t: Track, list?: Track[]) => void;
  playQueue: (list: Track[], startIndex?: number) => void;
  addToQueue: (t: Track) => void;
  addTracks: (list: Track[]) => void;
  playNext: (t: Track) => void;
  removeFromQueue: (index: number) => void;
  moveInQueue: (from: number, to: number) => void;
  clearQueue: () => {
    set({
      queue: [],
      originalQueue: [],
      index: 0,
      shuffle: false,
      isPlaying: false,
      isBuffering: false,
    });
    resetPlayerClock();
  },


  next: () => {
    const { queue, index, repeat } = get();
    if (!queue.length) return;

    if (repeat === "one") {
      set({ isPlaying: true, isBuffering: false });
      emitPlayerSeek(0);
      return;
    }

    if (index + 1 >= queue.length) {
      if (repeat === "all") {
        if (queue.length === 1) {
          set({ isPlaying: true, isBuffering: false });
        } else {
          set({ index: 0, isPlaying: true, isBuffering: true });
          resetPlayerClock();
        }
        emitPlayerSeek(0);
      } else {
        set({ isPlaying: false, isBuffering: false });
      }
      return;
    }

    set({ index: index + 1, isPlaying: true, isBuffering: true });
    resetPlayerClock();
  },
  prev: () => {
    const { index } = get();
    if (getPlayerClock().currentTime > 3 || index === 0) {
      emitPlayerSeek(0);
      return;
    }
    set({ index: index - 1, isPlaying: true, isBuffering: true });
    resetPlayerClock();
  },
  setPlaying: (p) => set({ isPlaying: p }),
  setExpanded: (expanded) => set({ isExpanded: expanded }),
  togglePlay: () => set((s) => ({ isPlaying: !s.isPlaying })),
  seek: (t) => emitPlayerSeek(t),
  setVolume: (v) => set({ volume: Math.max(0, Math.min(1, v)), muted: v === 0 }),
  toggleMute: () => set((s) => ({ muted: !s.muted })),
  setQuality: (q) => set({ quality: q }),
  toggleShuffle: () =>
    set((s) => {
      if (s.shuffle) {
        // Restore the stored order, keeping the same track playing.
        const current = s.queue[s.index];
        const idx = s.originalQueue.findIndex((t) => sameTrack(t, current));
        return { shuffle: false, queue: s.originalQueue, index: Math.max(0, idx) };
      }
      if (s.queue.length === 0) return s;
      const shuffled = shuffleArr(s.queue, s.index);
      return { shuffle: true, queue: shuffled, index: 0 };
    }),
  cycleRepeat: () =>
    set((s) => ({
      repeat: s.repeat === "off" ? "all" : s.repeat === "all" ? "one" : "off",
    })),
  setPlaybackRate: (r) => set({ playbackRate: r }),
  setSleepMinutes: (m) => set({ sleepAt: m === null ? null : Date.now() + m * 60_000 }),
  setAccent: (a) => set({ accent: a }),
}));

export function currentTrack(state: PlayerState) {
  return state.queue[state.index];
}
