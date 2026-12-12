/**
 * Shared media-query reads. Each helper mirrors a small set of duplicated
 * `window.matchMedia(...)` checks scattered across components and lib modules.
 * The `md` breakpoint (768px) is the phone/desktop switch; `isPhoneView`
 * additionally treats a coarse pointer as phone behaviour, so touch tablets
 * keep their touch behaviour.
 */
const PHONE = "(max-width: 767px)";
const COARSE = "(pointer: coarse)";
const STANDALONE = "(display-mode: standalone)";

export function mediaQuery(query: string): MediaQueryList {
  return window.matchMedia(query);
}

export function isPhone(): boolean {
  return typeof window !== "undefined" && window.matchMedia(PHONE).matches;
}

export function isCoarsePointer(): boolean {
  return typeof window !== "undefined" && window.matchMedia(COARSE).matches;
}

export function isPhoneView(): boolean {
  return isPhone() || isCoarsePointer();
}

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia(STANDALONE).matches || (navigator as any).standalone === true;
}
