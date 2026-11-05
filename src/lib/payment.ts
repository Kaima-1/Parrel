// Card helpers. The full card number never leaves the browser: only the brand, last 4 digits and expiry are kept.

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, "");
}

export function formatCardNumber(value: string): string {
  return onlyDigits(value).slice(0, 19).replace(/(.{4})/g, "$1 ").trim();
}

export function formatExpiry(value: string): string {
  const d = onlyDigits(value).slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

export function detectBrand(number: string): string {
  const n = onlyDigits(number);
  if (/^4/.test(n)) return "Visa";
  if (/^(5[1-5]|2(2[2-9]|[3-6]|7[01]|720))/.test(n)) return "Mastercard";
  if (/^(5060|5061|6500)/.test(n)) return "Verve";
  if (/^3[47]/.test(n)) return "Amex";
  return "Card";
}

// Luhn check catches most typing mistakes
export function isValidCardNumber(number: string): boolean {
  const n = onlyDigits(number);
  if (n.length < 13 || n.length > 19) return false;
  let sum = 0;
  let alt = false;
  for (let i = n.length - 1; i >= 0; i--) {
    let d = parseInt(n[i], 10);
    if (alt) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export function parseExpiry(value: string): { month: number; year: number } | null {
  const m = value.match(/^(\d{2})\/(\d{2})$/);
  if (!m) return null;
  const month = parseInt(m[1], 10);
  const year = 2000 + parseInt(m[2], 10);
  if (month < 1 || month > 12) return null;
  const now = new Date();
  if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) return null;
  return { month, year };
}

export function cardLabel(card: { brand: string; last4: string; exp_month?: number; exp_year?: number }): string {
  const exp = card.exp_month && card.exp_year ? ` · ${String(card.exp_month).padStart(2, "0")}/${String(card.exp_year).slice(-2)}` : "";
  return `${card.brand} •••• ${card.last4}${exp}`;
}

export function addressLabel(a: { label?: string; address: string; city?: string | null; state?: string | null }): string {
  const parts = [a.address, a.city, a.state].filter(Boolean).join(", ");
  return a.label ? `${a.label}: ${parts}` : parts;
}
