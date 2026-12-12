import Link from "next/link";
import type { ReactNode } from "react";

/** Shows a caption with #hashtags that open a search and @mentions that open the person's profile. Everything else stays plain text. */
export default function RichCaption({ text }: { text: string }) {
  // Per render: a shared regex keeps lastIndex between renders and React may render this more than once
  const tokenPattern = /(?<![\p{L}\p{N}_])(#[\p{L}\p{N}_]{2,30}|@[A-Za-z0-9_.]{2,30})/gu;
  const out: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = tokenPattern.exec(text))) {
    let token = m[0];
    // A full stop at the end of a sentence is not part of a username
    while (token.startsWith("@") && token.endsWith(".")) token = token.slice(0, -1);
    if (token.length < 3) continue;
    if (m.index > last) out.push(text.slice(last, m.index));
    const href = token.startsWith("#") ? `/explore?q=${encodeURIComponent(token)}` : `/user/${token.slice(1).toLowerCase()}`;
    out.push(<Link key={`${m.index}-${token}`} href={href} onClick={(e) => e.stopPropagation()} className="font-semibold text-blue-500">{token}</Link>);
    last = m.index + token.length;
    tokenPattern.lastIndex = last;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}
