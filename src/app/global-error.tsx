"use client";
import { useEffect } from "react";
import { reportError } from "@/lib/reportError";
import type { ErrorPageProps } from "@/types/ui";

/** The last safety net. It replaces the whole page, so it carries its own html and plain styles. */
export default function GlobalError({ error, retry }: ErrorPageProps) {
  useEffect(() => { reportError(error, "app"); }, [error]);
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "Arial, Helvetica, sans-serif", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", padding: 24 }}>
        <div>
          <h1 style={{ fontSize: 22, margin: "0 0 8px" }}>Something went wrong</h1>
          <p style={{ color: "#666", margin: "0 0 20px" }}>We have been told about it. Please try again.</p>
          <button onClick={retry} style={{ height: 44, padding: "0 24px", borderRadius: 999, border: 0, background: "#111", color: "#fff", fontWeight: 700, cursor: "pointer" }}>Try again</button>
        </div>
      </body>
    </html>
  );
}
