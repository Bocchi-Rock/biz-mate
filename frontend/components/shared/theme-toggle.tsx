"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n";

export type ThemeMode = "light" | "dark";

const THEME_STORAGE_KEY = "bizmate_theme";
const THEME_EVENT = "bizmate-theme-change";

function subscribeTheme(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => undefined;
  }
  window.addEventListener(THEME_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(THEME_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getClientTheme(): ThemeMode {
  if (typeof document === "undefined") {
    return "light";
  }
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function getServerTheme(): ThemeMode {
  return "light";
}

export function applyTheme(mode: ThemeMode): void {
  if (typeof document === "undefined") {
    return;
  }
  document.documentElement.classList.toggle("dark", mode === "dark");
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota / privacy mode restrictions.
  }
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function ThemeToggle({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const { t } = useT();
  const theme = React.useSyncExternalStore(
    subscribeTheme,
    getClientTheme,
    getServerTheme
  );

  function handleToggle() {
    applyTheme(theme === "dark" ? "light" : "dark");
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size={compact ? "icon" : "sm"}
      aria-label={theme === "dark" ? t("Switch to light theme") : t("Switch to dark theme")}
      onClick={handleToggle}
      className={cn(compact ? "" : "w-full justify-start", className)}
    >
      {theme === "dark" ? (
        <>
          <Sun className="h-4 w-4 text-foreground" />
          {compact ? null : <span>{t("Light theme")}</span>}
        </>
      ) : (
        <>
          <Moon className="h-4 w-4 text-muted-foreground" />
          {compact ? null : <span>{t("Dark theme")}</span>}
        </>
      )}
    </Button>
  );
}
