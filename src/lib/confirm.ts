"use client";

export interface ConfirmRequest {
  title: string;
  body?: string;
  confirmLabel?: string;
  /** The small line under the confirm button (looked up from the label when left out) */
  confirmHint?: string;
  cancelLabel?: string;
  danger?: boolean;
  resolve: (ok: boolean) => void;
}

let host: ((r: ConfirmRequest) => void) | null = null;
export const registerConfirmHost = (fn: ((r: ConfirmRequest) => void) | null) => { host = fn; };

/** Opens the app's confirmation popup and answers true or false. Falls back to the browser's own box if the host is not mounted. */
export function confirmAsk(opts: Omit<ConfirmRequest, "resolve">): Promise<boolean> {
  return new Promise((resolve) => {
    if (!host) return resolve(typeof window !== "undefined" ? window.confirm(opts.title) : false);
    host({ ...opts, resolve });
  });
}

/** Every place that can unfollow someone asks this first */
export const confirmUnfollow = (username?: string | null) =>
  confirmAsk({
    title: username ? `Unfollow @${username}?` : "Unfollow this account?",
    body: "Their posts will stop showing up in your friends activity. You can follow them again any time.",
    confirmLabel: "Unfollow",
    danger: true,
  });
