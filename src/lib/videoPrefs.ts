"use client";
import { useSyncExternalStore } from "react";

// One mute switch for every video in the app. Videos start muted (so they can autoplay).
// Once someone unmutes a video, the videos after it play with sound too.
let muted = true;
const listeners = new Set<() => void>();

export const isMuted = () => muted;
export const setMuted = (value: boolean) => {
  if (muted === value) return;
  muted = value;
  listeners.forEach((l) => l());
};

export function useMuted() {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; },
    () => muted,
    () => true
  );
}
