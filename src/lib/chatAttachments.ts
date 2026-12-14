/** Composite key for an attachment inside a chat message. */
export const attKey = (messageId: string, url: string) => `${messageId}|${url}`;

/** Local storage key holding hidden attachment keys for a signed-in user. */
export const hiddenAttKey = (userId: string) => `parrel:hidden-atts:${userId}`;

/** Removes one attachment URL and reports whether the remaining message would be empty. */
export function stripAttachment<T extends { url?: string }>(
  attachments: T[] | null | undefined,
  content: string | null | undefined,
  url: string,
): { attachments: T[]; deleteMessage: boolean } {
  const list = Array.isArray(attachments) ? attachments : [];
  const next = list.filter((a) => a?.url !== url);
  const hasText = typeof content === "string" && content.trim().length > 0;
  return { attachments: next, deleteMessage: next.length === 0 && !hasText };
}

/** Filters out attachments hidden for the current user. */
export function filterHiddenAttachments<T extends { url?: string }>(
  messageId: string,
  attachments: T[] | null | undefined,
  hiddenSet: Set<string>,
): T[] {
  const list = Array.isArray(attachments) ? attachments : [];
  if (!hiddenSet.size) return list;
  return list.filter((a) => !a?.url || !hiddenSet.has(attKey(messageId, a.url)));
}

/** True when deleting a single attachment should leave the rest of the message intact. */
export function canDeleteSingleAttachment(
  attachments: { url?: string }[] | null | undefined,
  content: string | null | undefined,
  messageId: string,
  hiddenSet: Set<string>,
): boolean {
  const live = filterHiddenAttachments(messageId, attachments, hiddenSet);
  if (live.length > 1) return true;
  return live.length === 1 && typeof content === "string" && content.trim().length > 0;
}

/** Drops stale local keys only when a freshly loaded message already removed that attachment for everyone. */
export function pruneConfirmedHiddenAtts(
  localKeys: string[],
  loadedMessages: { id: string; attachments?: { url?: string }[] | null }[],
  serverHiddenKeys: Set<string>,
): string[] {
  if (!localKeys.length || !loadedMessages.length) return localKeys;
  const byId = new Map(loadedMessages.map((m) => [m.id, m]));
  return localKeys.filter((k) => {
    if (serverHiddenKeys.has(k)) return true;
    const sep = k.indexOf("|");
    if (sep <= 0) return false;
    const msgId = k.slice(0, sep);
    const url = k.slice(sep + 1);
    const msg = byId.get(msgId);
    if (!msg) return true;
    return Array.isArray(msg.attachments) && msg.attachments.some((a) => a?.url === url);
  });
}
