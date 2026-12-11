"use client";

import { useMemo, useRef, useState } from "react";
import { MARKUP_COLORS, type Stroke, type StrokeKind, type TextItem } from "@/features/media/markup";
import { useEditHistory } from "@/features/media/useEditHistory";

export interface MarkupSnapshot {
  texts: TextItem[];
  strokes: Stroke[];
}

export interface UseMarkupEditorProps {
  initialTexts?: TextItem[];
  initialStrokes?: Stroke[];
  onHistoryChange?: (v: { texts: TextItem[]; strokes: Stroke[] }) => void;
}

export interface UseMarkupEditorResult {
  texts: TextItem[];
  setTexts: React.Dispatch<React.SetStateAction<TextItem[]>>;
  strokes: Stroke[];
  setStrokes: React.Dispatch<React.SetStateAction<Stroke[]>>;
  penColor: string;
  setPenColor: React.Dispatch<React.SetStateAction<string>>;
  pen: number;
  setPen: React.Dispatch<React.SetStateAction<number>>;
  drawKind: StrokeKind;
  setDrawKind: React.Dispatch<React.SetStateAction<StrokeKind>>;
  drawEmoji: string;
  setDrawEmoji: React.Dispatch<React.SetStateAction<string>>;
  nextId: React.MutableRefObject<number>;
  markupRef: { current: { texts: TextItem[]; strokes: Stroke[] } };
  snapshot: MarkupSnapshot;
  history: ReturnType<typeof useEditHistory<MarkupSnapshot>>;
}

export function useMarkupEditor({
  initialTexts = [],
  initialStrokes = [],
  onHistoryChange,
}: UseMarkupEditorProps = {}): UseMarkupEditorResult {
  const [texts, setTexts] = useState<TextItem[]>(initialTexts);
  const [strokes, setStrokes] = useState<Stroke[]>(initialStrokes);
  const [penColor, setPenColor] = useState(MARKUP_COLORS[2]);
  const [pen, setPen] = useState(0.012);
  const [drawKind, setDrawKind] = useState<StrokeKind>("pen");
  const [drawEmoji, setDrawEmoji] = useState("");

  const nextId = useRef(1);

  const markupRef = useRef({ texts, strokes });
  markupRef.current = { texts, strokes };

  const snapshot = useMemo<MarkupSnapshot>(() => ({ texts, strokes }), [texts, strokes]);

  const history = useEditHistory(snapshot, (v) => {
    setTexts(v.texts);
    setStrokes(v.strokes);
    onHistoryChange?.(v);
  });

  return {
    texts,
    setTexts,
    strokes,
    setStrokes,
    penColor,
    setPenColor,
    pen,
    setPen,
    drawKind,
    setDrawKind,
    drawEmoji,
    setDrawEmoji,
    nextId,
    markupRef,
    snapshot,
    history,
  };
}