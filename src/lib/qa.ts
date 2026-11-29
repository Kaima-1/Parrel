/** Checks for product questions, answers and review replies. Pure functions, so they are easy to test.
 *  The database enforces the same limits, so these only give people a quick, plain message before they send. */

export const MIN_QUESTION = 5;
export const MAX_QUESTION = 400;
export const MAX_ANSWER = 1000;
export const MAX_REPLY = 1000;
export const MAX_ORDER_NOTE = 500;

/** Collapses runs of spaces and more than one blank line, and trims the ends. Line breaks are kept. */
export function cleanText(value: string | null | undefined): string {
  return (value ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function countLinks(value: string): number {
  return (value.match(/https?:\/\/|www\./gi) || []).length;
}

export interface TextCheck { ok: boolean; message: string; value: string }

export function checkQuestion(raw: string): TextCheck {
  // Questions are one paragraph: line breaks become spaces
  const value = cleanText(raw).replace(/\n+/g, " ");
  if (value.length < MIN_QUESTION) return { ok: false, message: "Write a little more so the seller can help.", value };
  if (value.length > MAX_QUESTION) return { ok: false, message: `Keep your question under ${MAX_QUESTION} characters.`, value };
  if (countLinks(value) > 2) return { ok: false, message: "Please remove some links from your question.", value };
  return { ok: true, message: "", value };
}

/** An answer or a reply. Empty is allowed because it clears the text. */
export function checkAnswer(raw: string, max: number = MAX_ANSWER): TextCheck {
  const value = cleanText(raw);
  if (value.length > max) return { ok: false, message: `Keep it under ${max} characters.`, value };
  return { ok: true, message: "", value };
}

export function checkOrderNote(raw: string): TextCheck {
  const value = cleanText(raw);
  if (value.length > MAX_ORDER_NOTE) return { ok: false, message: `Keep the note under ${MAX_ORDER_NOTE} characters.`, value };
  return { ok: true, message: "", value };
}

/** Turns the database's own sentences, and network failures, into something kind. */
export function friendlyQaError(message: string | undefined | null): string {
  const m = (message || "").toLowerCase();
  if (!m) return "Something went wrong. Please try again.";
  if (m.includes("failed to fetch") || m.includes("network") || m.includes("load failed")) return "We could not reach the server. Check your connection and try again.";
  if (m.includes("could not find the function") || m.includes("schema cache") || m.includes("does not exist")) return "This feature is not switched on yet. Ask the Parrel team to run the latest SQL.";
  if (m.includes("permission denied")) return "You are not allowed to do that.";
  return message as string;
}
