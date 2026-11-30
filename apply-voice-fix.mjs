// Run from the Parrel folder: node apply-voice-fix.mjs
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
let failed = 0;
function edit(file, steps) {
  let t = fs.readFileSync(path.join(root, file), "utf8");
  let bad = 0;
  for (const [label, from, to] of steps) {
    const ok = from instanceof RegExp ? from.test(t) : t.includes(from);
    if (!ok) { console.log(`MISSING  ${file}: ${label}`); bad++; continue; }
    t = t.replace(from, typeof to === "function" ? to : () => to);
    console.log(`ok       ${file}: ${label}`);
  }
  if (bad) failed += bad; else fs.writeFileSync(path.join(root, file), t);
}

edit("src/components/system/ChatAlerts.tsx", [
  ["wave size", "<VoiceWave />", '<VoiceWave size="md" />'],
]);

edit("src/app/chat/page.tsx", [
  ["import", 'import { TypingDots } from "@/components/ui/TypingDots";', 'import { LiveDots } from "@/components/ui/TypingDots";'],
  ["state", "const [otherTyping, setOtherTyping] = useState(false);", "const [otherTyping, setOtherTyping] = useState(false);\n  const [otherVoice, setOtherVoice] = useState(false);"],
  ["voice listener", /\.on\("broadcast", \{ event: "typing" \}, \(\) => \{/, '.on("broadcast", { event: "voice" }, () => {\n        setOtherTyping(true);\n        setOtherVoice(true);\n        clearTimeout(typingTimer.current);\n        typingTimer.current = setTimeout(() => { setOtherTyping(false); setOtherVoice(false); }, 3000);\n      })\n      .on("broadcast", { event: "typing" }, () => {\n        setOtherVoice(false);'],
  ["send voice to room", 'const ping = () => inboxChannel.current?.send({ type: "broadcast", event: "voice", payload: { from: user?.id } });', 'const ping = () => {\n      inboxChannel.current?.send({ type: "broadcast", event: "voice", payload: { from: user?.id } });\n      roomChannel.current?.send({ type: "broadcast", event: "voice", payload: {} });\n    };'],
  ["indicators", /<TypingDots( size="md")? \/>/g, (m, s) => `<LiveDots voice={otherVoice}${s || ""} />`],
]);

console.log(failed ? "\nSome edits were not written. Send me this output." : "\nAll done.");
