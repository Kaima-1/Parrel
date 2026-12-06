import { useEffect, useLayoutEffect } from "react";

// useLayoutEffect on the phone or computer (runs before the first paint), plain useEffect on the server.
// Used to fill a page from the device cache right after hydration: the first render matches the server HTML
// (no mismatch, so no React error 418) and the cached data still shows before the screen is painted.
export const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
