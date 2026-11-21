"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Theme = "dark" | "light" | "system";

type ThemeProviderProps = {
  children: React.ReactNode;
};

type ThemeProviderState = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
};

const initialState: ThemeProviderState = {
  theme: "system",
  setTheme: () => null,
};

const ThemeProviderContext = createContext<ThemeProviderState>(initialState);

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  const [theme, setTheme] = useState<Theme>("system");
  const [ready, setReady] = useState(false);
  const supabase = createClient();

  useEffect(() => {
    const savedTheme = localStorage.getItem("ui-theme") as Theme;
    if (savedTheme) {
      setTheme(savedTheme);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const root = window.document.documentElement;
    root.classList.remove("light", "dark");

    const paint = (mode: "dark" | "light") => {
      root.classList.remove("light", "dark");
      root.classList.add(mode);
      root.style.colorScheme = mode;
      // The phone's status bar and browser chrome take the page colour
      const color = mode === "dark" ? "#010023" : "#FBF8F1";
      const metas = document.querySelectorAll('meta[name="theme-color"]');
      if (metas.length === 0) {
        const meta = document.createElement("meta");
        meta.name = "theme-color";
        meta.content = color;
        document.head.appendChild(meta);
      } else {
        metas.forEach((m) => { m.setAttribute("content", color); m.removeAttribute("media"); });
      }
    };

    if (theme === "system") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      paint(mq.matches ? "dark" : "light");
      localStorage.setItem("ui-theme", "system");
      const follow = () => paint(mq.matches ? "dark" : "light");
      mq.addEventListener("change", follow);
      return () => mq.removeEventListener("change", follow);
    }

    paint(theme);
    localStorage.setItem("ui-theme", theme);
  }, [theme, ready]);

  const value = {
    theme,
    setTheme: (newTheme: Theme) => {
      setTheme(newTheme);
    },
  };

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  );
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext);
  if (context === undefined) throw new Error("useTheme must be used within a ThemeProvider");
  return context;
};