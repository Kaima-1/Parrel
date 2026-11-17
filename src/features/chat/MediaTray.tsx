"use client";

import BottomSheet from "@/components/ui/BottomSheet";

interface Props {
  onFiles: (files: File[]) => void;
  onCamera: () => void;
  onClose: () => void;
}

// Attach tray laid out like WhatsApp: a grid of round colored buttons with a label under each.
// A web page cannot read a phone's camera roll, so Gallery and the other pickers open the phone's own file picker.
// Each picker is a real label around a real file input, which is what iPhones and Androids need in order to open it.
const GRID = "grid grid-cols-3 gap-y-6 gap-x-2 px-5 pt-2 pb-[max(1.75rem,env(safe-area-inset-bottom))]";
const CELL = "flex flex-col items-center gap-2 cursor-pointer active:scale-95 transition-transform select-none";

function Tile({ label, color, icon }: { label: string; color: string; icon: string }) {
  return (
    <>
      <span className={`w-14 h-14 rounded-full flex items-center justify-center text-white shadow-sm ${color}`}>
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d={icon} /></svg>
      </span>
      <span className="text-[13px] font-medium text-gray-700 dark:text-gray-200 leading-none">{label}</span>
    </>
  );
}

export default function MediaTray({ onFiles, onCamera, onClose }: Props) {
  const chosen = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length) { onFiles(files); onClose(); }
  };

  return (
    <BottomSheet
      onClose={onClose}
      className="bg-white dark:bg-[#1c1c1c] text-gray-900 dark:text-white border-t md:border border-gray-200 dark:border-gray-800"
      desktopClass="md:left-[calc(5rem+1rem)] md:bottom-24 md:top-auto md:w-[340px]"
      dim={false}
    >
      <div className={GRID}>
        <label className={CELL}>
          <input type="file" accept="image/*,video/*" multiple onChange={chosen} className="sr-only" />
          <Tile label="Gallery" color="bg-fuchsia-500" icon="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </label>
        <button type="button" onClick={() => { onClose(); onCamera(); }} className={CELL}>
          <Tile label="Camera" color="bg-rose-500" icon="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9zM15 13a3 3 0 11-6 0 3 3 0 016 0z" />
        </button>
        <label className={CELL}>
          <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip,.rar,application/*,text/*" multiple onChange={chosen} className="sr-only" />
          <Tile label="Document" color="bg-indigo-500" icon="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2zM13 3v5a1 1 0 001 1h5" />
        </label>
        <label className={CELL}>
          <input type="file" accept="audio/*" multiple onChange={chosen} className="sr-only" />
          <Tile label="Audio" color="bg-orange-500" icon="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2z" />
        </label>
        <label className={CELL}>
          <input type="file" multiple onChange={chosen} className="sr-only" />
          <Tile label="Any file" color="bg-sky-500" icon="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
        </label>
      </div>
    </BottomSheet>
  );
}
