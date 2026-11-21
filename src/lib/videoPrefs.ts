"use client";
import { useSyncExternalStore } from "react";

// One mute switch for every video in the app. Videos start muted (so they can autoplay).
// Once someone unmutes a video, the videos after it play with sound too.
let muted = true;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const isMuted = () => muted;
export const setMuted = (value: boolean) => {
  if (muted === value) return;
  muted = value;
  emit();
};

export function useMuted() {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; },
    () => muted,
    () => true
  );
}

/**
 * Mute or unmute from inside a tap. Browsers only allow sound when it is switched on during the gesture itself,
 * so the element is changed right here and not later from an effect. If the browser still refuses, the video stays muted.
 */
export function applyMute(video: HTMLVideoElement | null | undefined, next: boolean) {
  if (video) {
    video.muted = next;
    if (!next) {
      video.volume = 1;
      const p = video.play();
      if (p && typeof p.catch === "function") p.catch(() => { video.muted = true; setMuted(true); });
    }
  }
  setMuted(next);
}

// While the full screen viewer is open, videos behind it on the page stay paused and silent
let viewers = 0;
const viewerListeners = new Set<() => void>();
export const setViewerOpen = (open: boolean) => {
  viewers = Math.max(0, viewers + (open ? 1 : -1));
  viewerListeners.forEach((l) => l());
};
export function useViewerOpen() {
  return useSyncExternalStore(
    (cb) => { viewerListeners.add(cb); return () => { viewerListeners.delete(cb); }; },
    () => viewers > 0,
    () => false
  );
}
