// One way to tell the person something short, anywhere in the app. It always appears in the same themed pill
// (see ToastHost), so no screen falls back to the browser's plain alert box.
export function showToast(text: string) {
  if (typeof window !== "undefined" && text) window.dispatchEvent(new CustomEvent("parrel:toast", { detail: text }));
}
