"use client";

import { createContext, useContext, useEffect, useState } from "react";

export type Theme = "light" | "dark";
export type AccentColor = "indigo" | "emerald" | "violet" | "amber" | "rose";

export const ACCENT_OPTIONS: Array<{
  id: AccentColor;
  label: string;
  swatch: string;
}> = [
  { id: "indigo", label: "Indigo", swatch: "#6366f1" },
  { id: "emerald", label: "Emerald", swatch: "#10b981" },
  { id: "violet", label: "Violet", swatch: "#8b5cf6" },
  { id: "amber", label: "Amber", swatch: "#f59e0b" },
  { id: "rose", label: "Rose", swatch: "#f43f5e" },
];

interface ThemeContextValue {
  theme: Theme;
  accent: AccentColor;
  setTheme: (next: Theme) => void;
  setAccent: (next: AccentColor) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  accent: "indigo",
  setTheme: () => {},
  setAccent: () => {},
  toggleTheme: () => {},
});

function applyThemeClass(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
}

function applyAccentAttr(accent: AccentColor) {
  document.documentElement.setAttribute("data-accent", accent);
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("light");
  const [accent, setAccentState] = useState<AccentColor>("indigo");

  useEffect(() => {
    const storedTheme = window.localStorage.getItem("preppulse-theme") as Theme | null;
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const initialTheme: Theme =
      storedTheme === "light" || storedTheme === "dark"
        ? storedTheme
        : prefersDark
          ? "dark"
          : "light";
    setThemeState(initialTheme);
    applyThemeClass(initialTheme);

    const storedAccent = window.localStorage.getItem(
      "preppulse-accent"
    ) as AccentColor | null;
    const validAccent = ACCENT_OPTIONS.some((o) => o.id === storedAccent)
      ? (storedAccent as AccentColor)
      : "indigo";
    setAccentState(validAccent);
    applyAccentAttr(validAccent);
  }, []);

  const setTheme = (next: Theme) => {
    setThemeState(next);
    window.localStorage.setItem("preppulse-theme", next);
    applyThemeClass(next);
  };

  const setAccent = (next: AccentColor) => {
    setAccentState(next);
    window.localStorage.setItem("preppulse-accent", next);
    applyAccentAttr(next);
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  return (
    <ThemeContext.Provider
      value={{ theme, accent, setTheme, setAccent, toggleTheme }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
