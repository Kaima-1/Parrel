/** Small checks used by sign up, sign in and the settings pages. Pure functions, so they are easy to test. */

export const MIN_PASSWORD_LENGTH = 8;

export function isValidEmail(value: string): boolean {
  const v = value.trim();
  return v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
}

export interface PasswordCheck { score: 0 | 1 | 2 | 3 | 4; label: string; ok: boolean; tips: string[] }

/** A simple strength check. It rewards length first, then a mix of kinds of characters, and refuses common choices. */
export function checkPassword(pw: string): PasswordCheck {
  const tips: string[] = [];
  const common = /^(password|12345678|123456789|qwerty|abc12345|iloveyou|11111111|00000000|parrel)/i;
  if (pw.length < MIN_PASSWORD_LENGTH) tips.push(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw)) tips.push("Mix capital and small letters.");
  if (!/\d/.test(pw)) tips.push("Add a number.");
  if (!/[^A-Za-z0-9]/.test(pw)) tips.push("A symbol makes it stronger.");
  if (common.test(pw)) tips.push("That is a very common password.");

  let score = 0;
  if (pw.length >= MIN_PASSWORD_LENGTH) score++;
  if (pw.length >= 12) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw) && /\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw) && pw.length >= MIN_PASSWORD_LENGTH) score++;
  if (common.test(pw) || pw.length < MIN_PASSWORD_LENGTH) score = Math.min(score, 1);
  const s = Math.min(4, score) as 0 | 1 | 2 | 3 | 4;
  const label = pw.length === 0 ? "" : ["Too weak", "Weak", "Fair", "Good", "Strong"][s];
  return { score: s, label, ok: pw.length >= MIN_PASSWORD_LENGTH && !common.test(pw), tips };
}

const RESERVED = new Set(["admin", "administrator", "parrel", "support", "help", "official", "moderator", "staff", "system", "root", "security", "billing", "team", "api"]);

/** Usernames are 3 to 30 characters: letters, numbers, full stops and underscores. */
export function checkUsername(value: string): { ok: boolean; message: string } {
  const v = value.trim().toLowerCase();
  if (v.length < 3) return { ok: false, message: "Use at least 3 characters." };
  if (v.length > 30) return { ok: false, message: "Use 30 characters or fewer." };
  if (!/^[a-z0-9_.]+$/.test(v)) return { ok: false, message: "Use only letters, numbers, full stops and underscores." };
  if (/^[._]|[._]$/.test(v) || /[._]{2,}/.test(v)) return { ok: false, message: "Do not start or end with a symbol, or put two together." };
  if (RESERVED.has(v)) return { ok: false, message: "That name is kept for the Parrel team." };
  return { ok: true, message: "" };
}

/** Turns 0803 123 4567, +234 803 123 4567 or 2348031234567 into +2348031234567. Returns null if it is not a Nigerian mobile number. */
export function normalizeNgPhone(value: string): string | null {
  const digits = value.replace(/[^\d+]/g, "");
  let national = "";
  if (/^\+234\d{10}$/.test(digits)) national = digits.slice(4);
  else if (/^234\d{10}$/.test(digits)) national = digits.slice(3);
  else if (/^0\d{10}$/.test(digits)) national = digits.slice(1);
  else return null;
  return /^[789][01]\d{8}$/.test(national) ? `+234${national}` : null;
}

/** Plain sentences for the errors the sign in system sends back. */
export function friendlyAuthError(message: string | undefined | null): string {
  const m = (message || "").toLowerCase();
  if (!m) return "Something went wrong. Please try again.";
  if (m.includes("invalid login")) return "That email and password do not match. Check them and try again.";
  if (m.includes("email not confirmed")) return "Please confirm your email first. Check your inbox, or ask for a new confirmation email below.";
  if (m.includes("already registered") || m.includes("already been registered")) return "An account with this email already exists. Try logging in instead.";
  if (m.includes("rate limit") || m.includes("too many") || m.includes("over_email_send_rate_limit")) return "Too many tries. Please wait a few minutes and try again.";
  if (m.includes("password") && (m.includes("short") || m.includes("at least"))) return "That password is too short. Use at least 8 characters.";
  if (m.includes("same password")) return "Your new password must be different from the old one.";
  if (m.includes("failed to fetch") || m.includes("network") || m.includes("load failed")) return "We could not reach the server. Check your connection and try again.";
  if (m.includes("expired") || m.includes("invalid") && m.includes("token")) return "This link has expired. Please ask for a new one.";
  return message as string;
}
