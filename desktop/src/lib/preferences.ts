import * as React from "react";
import type { AppLanguage } from "@bizmate/shared";

export type ThemeMode = "light" | "dark";

const THEME_KEY = "bizmate_theme";
const LANG_KEY = "bizmate_lang";
const ACTIVE_BIZ_KEY = "bizmate_active_business_id";

export function useDesktopTheme(): {
  theme: ThemeMode;
  toggleTheme: () => void;
} {
  const [theme, setTheme] = React.useState<ThemeMode>(() =>
    document.documentElement.classList.contains("dark") ? "dark" : "light"
  );

  function toggleTheme() {
    const next: ThemeMode = theme === "dark" ? "light" : "dark";
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // ignore
    }
    setTheme(next);
  }

  return { theme, toggleTheme };
}

export function useDesktopLanguage(): {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
} {
  const [language, setLangState] = React.useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === "si" || saved === "ta" || saved === "en") return saved;
    } catch {
      // ignore
    }
    return "en";
  });

  function setLanguage(lang: AppLanguage) {
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // ignore
    }
    setLangState(lang);
  }

  return { language, setLanguage };
}

export function getSavedActiveBusinessId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_BIZ_KEY);
  } catch {
    return null;
  }
}

export function saveActiveBusinessId(businessId: string): void {
  try {
    localStorage.setItem(ACTIVE_BIZ_KEY, businessId);
  } catch {
    // ignore
  }
}

export const DESKTOP_COPY: Record<
  AppLanguage,
  {
    dashboard: string;
    transactions: string;
    capture: string;
    assistant: string;
    settings: string;
    signOut: string;
    addBusiness: string;
    exportCsv: string;
    confirmSave: string;
    confirmAll: string;
  }
> = {
  en: {
    dashboard: "Dashboard",
    transactions: "Transactions",
    capture: "AI Capture",
    assistant: "AI Assistant",
    settings: "Settings",
    signOut: "Sign out",
    addBusiness: "Add business",
    exportCsv: "Export CSV",
    confirmSave: "Confirm & Save",
    confirmAll: "Confirm & Save All",
  },
  si: {
    dashboard: "උපකරණ පුවරුව",
    transactions: "ගනුදෙනු",
    capture: "AI සටහන්",
    assistant: "AI සහායක",
    settings: "සැකසුම්",
    signOut: "පිටවන්න",
    addBusiness: "නව ව්‍යාපාරයක්",
    exportCsv: "CSV බාගත",
    confirmSave: "තහවුරු කර සුරකින්න",
    confirmAll: "සියල්ල සුරකින්න",
  },
  ta: {
    dashboard: "முகப்பு",
    transactions: "பரிவர்த்தனைகள்",
    capture: "AI பதிவு",
    assistant: "AI உதவியாளர்",
    settings: "அமைப்புகள்",
    signOut: "வெளியேறு",
    addBusiness: "புதிய வணிகம்",
    exportCsv: "CSV பதிவிறக்கு",
    confirmSave: "உறுதிப்படுத்தி சேமி",
    confirmAll: "அனைத்தையும் சேமி",
  },
};
