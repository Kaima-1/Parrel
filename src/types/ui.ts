import type { ReactNode } from "react";

/** Screen rectangle of the control that opened a floating menu. */
export interface AnchorRect {
  top: number;
  left: number;
  bottom: number;
  right: number;
}

/** Props Next passes to an `error.tsx` boundary. */
export interface ErrorPageProps {
  error: unknown;
  retry: () => void;
}

/** One row in any action sheet, floating menu or confirmation popup. */
export interface MenuAction {
  label: string;
  /** The small line under the label (a default is looked up from the label when left out) */
  hint?: string;
  /** SVG path data for a 24px outline icon */
  icon?: string;
  /** Optional custom leading content, such as a stack of friend avatars. */
  iconNode?: ReactNode;
  danger?: boolean;
  onClick: () => void;
}
