"use client";

// A loading screen appears the moment a page has nothing to show yet. It used to wait a moment while moving around the app,
// but the route's own loading screen is already on screen by then, so waiting left a blank gap (skeleton, blank, skeleton) that
// read as flicker. Now the skeleton stays continuous from the tap until the content arrives.
// Kept for old callers: markAppWarm and the delay prop do nothing any more.

export const markAppWarm = () => {};

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export default function LoadingGate({ children }: { children: React.ReactNode; delay?: number }) {
  return <>{children}</>;
}
