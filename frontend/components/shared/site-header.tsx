"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Download, Home, LogIn, UserPlus } from "lucide-react";
import { usePathname } from "next/navigation";
import { BizMateLogo } from "@/components/shared/bizmate-logo";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { useT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function SiteHeader() {
  const { copy, t } = useT();
  const isLandingPage = usePathname() === "/";
  const utilityLabel = isLandingPage ? "Downloads" : "Home";
  const UtilityIcon = isLandingPage ? Download : Home;
  const [signedIn, setSignedIn] = React.useState<boolean | null>(() =>
    getSupabaseConfig().isConfigured ? null : false
  );

  React.useEffect(() => {
    if (!getSupabaseConfig().isConfigured) {
      return;
    }

    const supabase = createClient();
    let active = true;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setSignedIn(Boolean(session));
    });

    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) setSignedIn(Boolean(data.session));
      })
      .catch(() => {
        if (active) setSignedIn(false);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  return (
    <header className="material sticky top-0 z-30 border-b border-border/80 shadow-sm shadow-foreground/5">
      <div className="mx-auto flex min-h-16 max-w-6xl flex-nowrap items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-6">
        <div className="flex shrink-0 items-center gap-3">
          <Link href="/" aria-label="BizMate AI Home">
            <BizMateLogo size="sm" iconOnly className="md:hidden" />
            <BizMateLogo size="md" className="hidden md:flex" />
          </Link>
          <Badge variant="default" className="hidden md:inline-flex">
            {t("LKR Ready")}
          </Badge>
        </div>

        <div className="flex min-w-0 shrink items-center justify-end gap-1.5 sm:gap-2.5">
          <LanguageSwitcher
            compact
            className="shrink-0 [&_button]:px-1.5 sm:[&_button]:px-2.5"
          />
          <ThemeToggle compact className="size-8 rounded-lg md:size-10 md:rounded-xl" />
          <Link href={isLandingPage ? "/downloads" : "/"}>
            <Button
              variant="ghost"
              size="sm"
              aria-label={t(utilityLabel)}
              className="h-8 w-8 px-0 text-[11px] md:w-auto md:px-3 md:text-xs"
            >
              <UtilityIcon className="size-4 md:mr-1.5" />
              <span className="hidden md:inline">{t(utilityLabel)}</span>
            </Button>
          </Link>

          {signedIn === null ? null : signedIn ? (
            <Link href="/dashboard">
              <Button size="sm" className="h-8 px-2.5 text-[11px] md:px-3 md:text-xs">
                {t("Dashboard")}
              </Button>
            </Link>
          ) : (
            <>
              <Link href="/login">
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={copy.landing.signIn}
                  className="h-8 w-8 px-0 text-[11px] md:w-auto md:px-3 md:text-xs"
                >
                  <LogIn className="size-4 md:hidden" />
                  <span className="hidden md:inline">{copy.landing.signIn}</span>
                </Button>
              </Link>
              <Link href="/register">
                <Button
                  size="sm"
                  aria-label={copy.landing.getStarted}
                  className="h-8 w-8 px-0 text-[11px] min-[380px]:w-auto min-[380px]:px-2.5 md:px-3 md:text-xs"
                >
                  <UserPlus className="size-4 min-[380px]:hidden" />
                  <span className="hidden min-[380px]:inline">{copy.landing.getStarted}</span>
                  <ArrowRight className="hidden h-3.5 w-3.5 min-[380px]:block" />
                </Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
