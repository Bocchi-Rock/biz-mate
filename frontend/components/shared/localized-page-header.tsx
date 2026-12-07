"use client";

import * as React from "react";
import { useT } from "@/lib/i18n";

export function LocalizedPageHeader({
  title,
  description,
  values,
  translateTitle = true,
  action,
  badge,
}: {
  title: string;
  description: string;
  values?: Readonly<Record<string, string | number>>;
  translateTitle?: boolean;
  action?: React.ReactNode;
  badge?: React.ReactNode;
}) {
  const { t } = useT();
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {translateTitle ? t(title) : title}
          </h1>
          {badge}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {t(description, values)}
        </p>
      </div>
      {action}
    </div>
  );
}

export function LocalizedText({
  source,
  values,
}: {
  source: string;
  values?: Readonly<Record<string, string | number>>;
}) {
  const { t } = useT();
  return <>{t(source, values)}</>;
}
