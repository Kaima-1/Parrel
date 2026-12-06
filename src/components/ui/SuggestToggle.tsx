"use client";

interface Props {
  open: boolean;
  onClick: () => void;
  label: string;
  /** Extra look classes from the page (soft glass shadow) */
  className?: string;
}

const PERSON_PLUS = "M18 9v6m3-3h-6M13 7a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z";
const EASE = "transition-[transform,opacity] duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)]";

/**
 * The round "add account" button. Both icons sit on top of each other inside one 20px box, so the icon is always
 * dead centre in the circle (before, the hidden icon took up room beside it and pushed the visible one to the left).
 */
export default function SuggestToggle({ open, onClick, label, className = "" }: Props) {
  return (
    <button onClick={onClick} aria-label={label} aria-expanded={open} className={`glass-pill ${className} !p-0 !w-10 shrink-0 !text-[var(--app-text)]`}>
      <span className="relative block w-5 h-5">
        <svg className={`absolute inset-0 w-5 h-5 ${EASE} ${open ? "opacity-0 rotate-90 scale-50" : "opacity-100 rotate-0 scale-100"}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={PERSON_PLUS} /></svg>
        <svg className={`absolute inset-0 w-5 h-5 ${EASE} ${open ? "opacity-100 rotate-0 scale-100" : "opacity-0 -rotate-90 scale-50"}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M6 18L18 6M6 6l12 12" /></svg>
      </span>
    </button>
  );
}
