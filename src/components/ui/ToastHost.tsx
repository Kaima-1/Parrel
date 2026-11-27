"use client";

import { useEffect, useState } from "react";
import Toast from "@/components/ui/Toast";

/** Shows every message sent with showToast() (lib/toast.ts) in the app's one toast look. */
export default function ToastHost() {
  const [note, setNote] = useState<{ id: number; text: string } | null>(null);
  useEffect(() => {
    const on = (e: Event) => setNote({ id: Date.now(), text: String((e as CustomEvent).detail || "") });
    window.addEventListener("parrel:toast", on);
    return () => window.removeEventListener("parrel:toast", on);
  }, []);
  if (!note) return null;
  return <Toast key={note.id} text={note.text} z={900} ms={3400} onDismiss={() => setNote(null)} />;
}
