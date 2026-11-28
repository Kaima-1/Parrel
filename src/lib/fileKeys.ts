/** Turns a public file address back into the storage key it was saved under, or null if it is not one of ours. */
export function keyFromUrl(url: string | null | undefined, publicBase: string | undefined): string | null {
  if (!url || !publicBase) return null;
  const base = publicBase.replace(/\/$/, "") + "/";
  if (!url.startsWith(base)) return null;
  const key = url.slice(base.length).split(/[?#]/)[0];
  // Our keys are flat names made of letters, digits, dots, dashes and underscores.
  return /^[a-zA-Z0-9._-]{5,250}$/.test(key) ? key : null;
}

/** The start of every key a person's uploads can have. Product and variant pictures are left out on purpose:
 *  they are removed through the cleanup queue, which keeps any picture an order still shows. */
export const PERSONAL_FILE_PREFIXES = ["story", "avatar", "cover", "banner", "chat", "post", "review", "dispute", "advert", "store-logo", "store-banner", "store-cover"] as const;
