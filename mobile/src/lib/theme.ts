export type ThemeMode = "light" | "dark";

export interface MobilePalette {
  background: string;
  card: string;
  text: string;
  muted: string;
  border: string;
  primary: string;
  primaryText: string;
  accent: string;
  accentText: string;
  danger: string;
  secondary: string;
}

export const PALETTES: Record<ThemeMode, MobilePalette> = {
  light: {
    background: "#f8fafc",
    card: "#ffffff",
    text: "#0f172a",
    muted: "#64748b",
    border: "#e2e8f0",
    primary: "#059669",
    primaryText: "#ffffff",
    accent: "#ecfdf5",
    accentText: "#065f46",
    danger: "#e11d48",
    secondary: "#f1f5f9",
  },
  dark: {
    background: "#090d16",
    card: "#111827",
    text: "#f8fafc",
    muted: "#94a3b8",
    border: "#1e293b",
    primary: "#10b981",
    primaryText: "#022c22",
    accent: "#064e3b",
    accentText: "#a7f3d0",
    danger: "#f43f5e",
    secondary: "#1e293b",
  },
};
