import * as React from "react";
import { cn } from "@/lib/utils";

interface BizMateLogoProps {
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
  subtitle?: string;
  className?: string;
}

const SIZE_MAP = {
  sm: 32,
  md: 36,
  lg: 42,
} as const;

export function BizMateLogo({
  size = "md",
  showSubtitle = false,
  subtitle = "Business Assistant",
  className,
}: BizMateLogoProps) {
  const px = SIZE_MAP[size];

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo.png"
        alt="BizMate AI"
        width={px}
        height={px}
        className="shrink-0 rounded-lg shadow-xs"
      />
      <div className="leading-tight">
        <span className="block text-sm font-semibold text-neutral-900 dark:text-neutral-100">
          BizMate AI
        </span>
        {showSubtitle ? (
          <span className="mt-0.5 block text-xs text-neutral-500 dark:text-neutral-400">
            {subtitle}
          </span>
        ) : null}
      </div>
    </div>
  );
}
