import type { ReactNode } from "react";

const TLDS = "com|net|org|io|co|ng|app|dev|me|store|shop|xyz|info|ly|tv|gg|edu|gov|uk|us|ai";
const URL_RE = new RegExp(`((?:https?:\\/\\/|www\\.)[^\\s<]+[^\\s<.,;:!?)"'\\]]|\\b[a-z0-9-]+(?:\\.[a-z0-9-]+)*\\.(?:${TLDS})\\b(?:\\/[^\\s<]*[^\\s<.,;:!?)"'\\]])?)`, "gi");

/** Turns links in a message into tappable links that open in the browser. Everything else stays plain text. */
export function linkify(text: string, linkClass: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  URL_RE.lastIndex = 0;
  while ((m = URL_RE.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const raw = m[0];
    const href = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    out.push(
      <a key={`${m.index}-${raw}`} href={href} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()} draggable={false} style={{ WebkitTouchCallout: "none", WebkitUserSelect: "none", userSelect: "none" }} className={`underline underline-offset-2 break-all font-medium ${linkClass}`}>{raw}</a>
    );
    last = m.index + raw.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
