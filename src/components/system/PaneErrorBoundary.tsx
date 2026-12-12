"use client";
import { useEffect } from "react";
import { catchError, type ErrorInfo } from "next/error";
import ErrorPanel from "@/components/system/ErrorPanel";
import { reportError } from "@/lib/reportError";

export interface PaneErrorBoundaryProps {
  /** Shown in the fallback and the error log, e.g. "Orders". */
  name: string;
}

function PaneFallback({ name }: PaneErrorBoundaryProps, { error, retry }: ErrorInfo) {
  useEffect(() => { reportError(error, `pane:${name}`); }, [error, name]);
  return <ErrorPanel compact retry={retry} title={`${name} could not load`} message="The rest of your dashboard is still here. Try this one again." />;
}

/** Keeps one broken dashboard tab from taking down the whole seller console. */
const PaneErrorBoundary = catchError(PaneFallback);

export default PaneErrorBoundary;
