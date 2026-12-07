"use client";

import * as React from "react";
import { Languages } from "lucide-react";
import { cn } from "@/lib/utils";
import { LANGUAGE_OPTIONS, useLanguage, useT } from "@/lib/i18n";

export function LanguageSwitcher({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const { language, setLanguage } = useLanguage();
  const { t } = useT();

  return (
    <div
      role="group"
      aria-label={t("Select language")}
      className={cn(
        "inline-flex items-center rounded-xl border border-border bg-secondary/60 p-1",
        compact ? "gap-1" : "w-full justify-between gap-2 px-2 py-1.5",
        className
      )}
    >
      {compact ? null : (
        <span className="flex shrink-0 items-center gap-1.5 pl-1 text-xs font-medium text-muted-foreground">
          <Languages className="h-3.5 w-3.5" />
        </span>
      )}
      <div className={cn("flex items-center gap-1", !compact && "flex-1 justify-end")}>
        {LANGUAGE_OPTIONS.map((opt) => {
          const active = language === opt.code;
          return (
            <button
              key={opt.code}
              type="button"
              onClick={() => setLanguage(opt.code)}
              title={opt.label}
              className={cn(
                "cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold leading-none transition-all whitespace-nowrap",
                active
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {compact ? opt.shortLabel : opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
