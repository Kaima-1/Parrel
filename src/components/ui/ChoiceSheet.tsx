"use client";

import BottomSheet from "@/components/ui/BottomSheet";

export interface Choice { label: string; hint?: string; danger?: boolean; onClick: () => void }

// A short question with clear answers, used before anything that deletes. Cancel is always the last, easy to reach option.
export default function ChoiceSheet({ title, message, choices, onClose }: { title: string; message?: string; choices: Choice[]; onClose: () => void }) {
  return (
    <BottomSheet onClose={onClose} z={270} className="bg-white dark:bg-[#12123C] text-gray-900 dark:text-white" desktopClass="md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-[380px]">
      <div className="px-5 pt-1 md:pt-5 pb-2 text-center">
        <h3 className="text-lg font-bold">{title}</h3>
        {message && <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{message}</p>}
      </div>
      <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-2">
        {choices.map((c) => (
          <button key={c.label} onClick={() => { c.onClick(); onClose(); }} className={`w-full min-h-[52px] rounded-2xl px-4 py-2.5 text-center font-semibold active:scale-[0.98] transition ${c.danger ? "bg-red-50 dark:bg-red-900/20 text-red-500" : "bg-gray-100 dark:bg-[#1C1C4A]"}`}>
            {c.label}
            {c.hint && <span className="block text-xs font-normal opacity-70 mt-0.5">{c.hint}</span>}
          </button>
        ))}
        <button onClick={onClose} className="w-full min-h-[52px] rounded-2xl px-4 py-2.5 text-center font-semibold text-gray-500">Cancel</button>
      </div>
    </BottomSheet>
  );
}
