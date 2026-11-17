"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useOutsideDismiss } from "@/hooks/useOutsideDismiss";

export interface DropdownOption {
  value: string;
  label: string;
  /** Shown on the right, for example a price */
  right?: string;
  /** Small line under the label */
  hint?: string;
}

interface Props {
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
}

/** A drop down menu button: one tappable pill showing the current choice, opening a list of choices below (or above when there is no room). */
export default function DropdownSelect({ value, options, onChange, placeholder = "Choose", ariaLabel, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const [active, setActive] = useState(-1);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const selected = options.find((o) => o.value === value);

  useOutsideDismiss(open, (t) => !!root.current?.contains(t), () => setOpen(false));

  const openMenu = () => {
    if (disabled) return;
    const rect = button.current?.getBoundingClientRect();
    if (rect) {
      const needed = Math.min(options.length, 5) * 56 + 16;
      setUp(window.innerHeight - rect.bottom < needed && rect.top > needed);
    }
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const el = document.getElementById(`${listId}-${active}`);
    el?.scrollIntoView({ block: "nearest" });
  }, [active, open, listId]);

  const choose = (v: string) => {
    onChange(v);
    setOpen(false);
    button.current?.focus();
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") { e.preventDefault(); openMenu(); }
      return;
    }
    if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(options.length - 1, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (options[active]) choose(options[active].value); }
    else if (e.key === "Tab") setOpen(false);
  };

  return (
    <div ref={root} className="relative" onKeyDown={onKey}>
      <button
        ref={button}
        type="button"
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openMenu())}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        className={`w-full min-h-[52px] flex items-center justify-between gap-3 px-5 rounded-full border-2 bg-white dark:bg-[#16181C] text-left transition-colors disabled:opacity-50 ${open ? "border-black dark:border-white" : "border-gray-200 dark:border-gray-700 hover:border-gray-400"}`}
      >
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{selected ? selected.label : <span className="text-gray-500 font-medium">{placeholder}</span>}</span>
        {selected?.right && <span className="text-sm font-bold shrink-0">{selected.right}</span>}
        <svg className={`w-4 h-4 text-gray-500 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" /></svg>
      </button>

      {open && (
        <ul
          id={listId}
          role="listbox"
          className={`absolute z-40 left-0 right-0 max-h-72 overflow-y-auto overscroll-contain rounded-3xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#1c1f24] shadow-2xl p-2 anim-pop ${up ? "bottom-full mb-2" : "top-full mt-2"}`}
        >
          {options.map((o, i) => {
            const isSel = o.value === value;
            return (
              <li key={o.value} id={`${listId}-${i}`} role="option" aria-selected={isSel}>
                <button
                  type="button"
                  onClick={() => choose(o.value)}
                  onMouseEnter={() => setActive(i)}
                  className={`w-full min-h-[52px] flex items-center gap-3 px-4 rounded-2xl text-left transition-colors ${i === active ? "bg-gray-100 dark:bg-gray-800" : ""}`}
                >
                  <span className="w-5 shrink-0">{isSel && <svg className="w-5 h-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold truncate">{o.label}</span>
                    {o.hint && <span className="block text-xs text-gray-500 truncate">{o.hint}</span>}
                  </span>
                  {o.right && <span className="text-sm font-bold shrink-0">{o.right}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
