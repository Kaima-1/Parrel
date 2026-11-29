// Run from the Parrel folder: node apply-chat-alerts.mjs
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const write = (p, t) => fs.writeFileSync(path.join(root, p), t);
let failed = 0;

function edit(file, steps) {
  let t = read(file);
  for (const [label, from, to, optional] of steps) {
    const hit = from instanceof RegExp ? from.test(t) : t.includes(from);
    if (!hit) { console.log(`${optional ? "skip" : "MISSING"}  ${file}: ${label}`); if (!optional) failed++; continue; }
    t = t.replace(from, typeof to === "function" ? to : () => to);
    console.log(`ok       ${file}: ${label}`);
  }
  if (!failed) write(file, t);
}

// 1. Layout: remove the old banner, add the new listener
edit("src/app/layout.tsx", [
  ["remove PushBanner", /^.*PushBanner.*\r?\n/gm, "", true],
  ["import ChatAlerts", /(import ConnectionBanner from "@\/components\/system\/ConnectionBanner";)/, (m) => `${m}\nimport ChatAlerts from "@/components/system/ChatAlerts";`],
  ["mount ChatAlerts", /(<ConnectionBanner \/>)/, (m) => `${m}\n          <ChatAlerts />`],
]);

// 2. Chat room: tell the other person's inbox when typing, recording, or sending
edit("src/app/chat/page.tsx", [
  ["inbox ref", "const lastTypingSent = useRef(0);", "const lastTypingSent = useRef(0);\n  const inboxChannel = useRef<any>(null);"],
  ["open inbox channel", "roomChannel.current = channel;", "roomChannel.current = channel;\n    const inbox = supabase.channel(`inbox:${selectedUser.id}`);\n    inbox.subscribe();\n    inboxChannel.current = inbox;"],
  ["close inbox channel", "supabase.removeChannel(channel); roomChannel.current = null;", "supabase.removeChannel(channel); roomChannel.current = null; supabase.removeChannel(inbox); inboxChannel.current = null;"],
  ["message sent ping", 'roomChannel.current?.send({ type: "broadcast", event: "msg", payload: { id, row } });', 'roomChannel.current?.send({ type: "broadcast", event: "msg", payload: { id, row } });\n    inboxChannel.current?.send({ type: "broadcast", event: "msg", payload: { from: user.id } });'],
  ["typing ping", 'roomChannel.current?.send({ type: "broadcast", event: "typing", payload: {} });', 'roomChannel.current?.send({ type: "broadcast", event: "typing", payload: {} });\n      inboxChannel.current?.send({ type: "broadcast", event: "typing", payload: { from: user?.id } });'],
  ["voice ping", "  const onTyping = (value: string) => {", "  useEffect(() => {\n    if (!recordingVoice) return;\n    const ping = () => inboxChannel.current?.send({ type: \"broadcast\", event: \"voice\", payload: { from: user?.id } });\n    ping();\n    const t = setInterval(ping, 2000);\n    return () => clearInterval(t);\n  }, [recordingVoice, user]);\n  const onTyping = (value: string) => {"],
]);

// 3. Nav bar: red dot on Chats
edit("src/components/layout/Navbar.tsx", [
  ["state", "const [unreadCount, setUnreadCount] = useState(navCache.unread);", "const [unreadCount, setUnreadCount] = useState(navCache.unread);\n  const [chatUnread, setChatUnread] = useState(false);"],
  ["check effect", "  // Click outside collapses every popup", `  // Red dot on the Chats icon while there are unread messages
  useEffect(() => {
    if (!meId) { setChatUnread(false); return; }
    let off = false;
    const check = async () => {
      const [{ count: a }, { count: b }] = await Promise.all([
        supabase.from("messages").select("id", { count: "exact", head: true }).neq("sender_id", meId).eq("is_read", false),
        supabase.from("chat_settings").select("other_user_id", { count: "exact", head: true }).eq("user_id", meId).eq("is_unread", true),
      ]);
      if (!off) setChatUnread((a || 0) + (b || 0) > 0);
    };
    const onVis = () => { if (document.visibilityState === "visible") check(); };
    check();
    window.addEventListener("parrel:chat-refresh", check);
    document.addEventListener("visibilitychange", onVis);
    return () => { off = true; window.removeEventListener("parrel:chat-refresh", check); document.removeEventListener("visibilitychange", onVis); };
  }, [meId, pathname, supabase]);

  // Click outside collapses every popup`],
  ["mobile dot", '<span className="w-7 h-7 flex items-center justify-center"><Icon name={l.icon} filled={on} /></span>', '<span className="relative w-7 h-7 flex items-center justify-center"><Icon name={l.icon} filled={on} />{l.href === "/chat" && chatUnread && <span className="absolute top-0 right-0 w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-[#FBF8F1] dark:ring-[#000017]" />}</span>'],
  ["desktop dot", /(\{\[NAV\.messages, NAV\.cart\]\.map\(\(l\) => \(\s*<Link[^>]*>\s*)<Icon name=\{l\.icon\} className="w-6 h-6 shrink-0" filled=\{pathname === l\.href\} \/>/, (m, a) => `${a}<span className="relative shrink-0"><Icon name={l.icon} className="w-6 h-6" filled={pathname === l.href} />{l.href === "/chat" && chatUnread && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-red-500" />}</span>`, true],
]);

// 4. Product menu: opens upward near the bottom so the nav bar never covers it
edit("src/app/dashboard/products/page.tsx", [
  ["state", "const [menuFor, setMenuFor] = useState<string | null>(null);", "const [menuFor, setMenuFor] = useState<string | null>(null);\n  const [menuUp, setMenuUp] = useState(false);"],
  ["button", "onClick={() => setMenuFor(menuFor === p.id ? null : p.id)}", "onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); const below = window.innerHeight - r.bottom; setMenuUp(below < 400 && r.top > below); setMenuFor(menuFor === p.id ? null : p.id); }}"],
  ["menu position", 'absolute right-0 top-full mt-1 w-52 ${MENU_CARD} z-50 anim-pop', 'absolute right-0 ${menuUp ? "bottom-full mb-1" : "top-full mt-1"} w-52 ${MENU_CARD} z-40 anim-pop'],
]);

console.log(failed ? "\nNothing was written for the files marked MISSING. Send me that output." : "\nAll done.");
