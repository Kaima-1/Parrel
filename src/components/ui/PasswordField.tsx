"use client";
import { useState } from "react";
import { checkPassword } from "@/lib/validators";

const INPUT = "w-full bg-gray-50 dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3 pr-12 text-sm focus:ring-2 focus:ring-black dark:focus:ring-white outline-none";
const BAR = ["bg-red-500", "bg-red-500", "bg-amber-500", "bg-lime-500", "bg-green-500"];

/** A password box with a show and hide button, and an optional strength meter for choosing a new password. */
export default function PasswordField({ label, value, onChange, autoComplete = "current-password", showStrength = false, placeholder = "••••••••" }: {
  label: string; value: string; onChange: (v: string) => void; autoComplete?: string; showStrength?: boolean; placeholder?: string;
}) {
  const [shown, setShown] = useState(false);
  const check = showStrength ? checkPassword(value) : null;
  return (
    <div>
      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">{label}</label>
      <div className="relative">
        <input type={shown ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} required autoComplete={autoComplete} className={INPUT} placeholder={placeholder} />
        <button type="button" onClick={() => setShown((s) => !s)} aria-label={shown ? "Hide password" : "Show password"} aria-pressed={shown}
          className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
          {shown ? (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" /></svg>
          ) : (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
          )}
        </button>
      </div>
      {check && value.length > 0 && (
        <div className="mt-2" aria-live="polite">
          <div className="flex gap-1">{[1, 2, 3, 4].map((i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${check.score >= i ? BAR[check.score] : "bg-gray-200 dark:bg-gray-800"}`} />)}</div>
          <p className="text-xs text-gray-500 mt-1">{check.label}{check.tips[0] ? `. ${check.tips[0]}` : ""}</p>
        </div>
      )}
    </div>
  );
}
