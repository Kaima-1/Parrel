"use client";
import { useEffect } from "react";
import ErrorPanel from "@/components/system/ErrorPanel";
import { reportError } from "@/lib/reportError";
import type { ErrorPageProps } from "@/types/ui";

export default function RouteError({ error, retry }: ErrorPageProps) {
  useEffect(() => { reportError(error, "page"); }, [error]);
  return <ErrorPanel retry={retry} homeHref="/" />;
}
