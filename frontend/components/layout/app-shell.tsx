"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Receipt,
  Sparkles,
  Bot,
  Settings,
  LogOut,
  Menu,
  X,
  Building2,
  ChevronDown,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { setActiveBusinessCookie } from "@/lib/active-business";
import { BizMateLogo } from "@/components/shared/bizmate-logo";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { useT } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import type { Business } from "@/types/database";
import { UI_MOTION } from "@bizmate/shared";
import { motion } from "motion/react";

interface NavItem {
  href: string;
  key: "dashboard" | "transactions" | "capture" | "assistant" | "settings";
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", key: "dashboard", icon: LayoutDashboard },
  { href: "/transactions", key: "transactions", icon: Receipt },
  { href: "/capture", key: "capture", icon: Sparkles },
  { href: "/assistant", key: "assistant", icon: Bot },
  { href: "/settings", key: "settings", icon: Settings },
];

export function AppShell({
  businessName,
  currency = "LKR",
  activeBusinessId,
  businesses = [],
  children,
}: {
  businessName?: string;
  currency?: string;
  activeBusinessId?: string;
  businesses?: Business[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { copy, t } = useT();
  const activeBusiness =
    businesses.find((business) => business.id === activeBusinessId) ?? businesses[0];
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [businessMenuOpen, setBusinessMenuOpen] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);
  const businessMenuRef = React.useRef<HTMLDivElement | null>(null);

  function handleBusinessSwitch(nextBusinessId: string) {
    if (!nextBusinessId || nextBusinessId === activeBusinessId) {
      return;
    }
    setActiveBusinessCookie(nextBusinessId);
    setBusinessMenuOpen(false);
    setMobileOpen(false);
    router.refresh();
  }

  React.useEffect(() => {
    if (!businessMenuOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !businessMenuRef.current?.contains(event.target)
      ) {
        setBusinessMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setBusinessMenuOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [businessMenuOpen]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const { isConfigured } = getSupabaseConfig();
      if (isConfigured) {
        const supabase = createClient();
        await supabase.auth.signOut();
      }
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground lg:flex">
      {/* Mobile Header */}
      <header className="material sticky top-0 z-30 flex items-center justify-between border-b border-border/80 px-4 py-3 shadow-sm shadow-foreground/5 lg:hidden">
        <Link href="/dashboard" className="flex items-center">
          <BizMateLogo size="sm" />
        </Link>
        <div className="flex items-center gap-1.5">
          <LanguageSwitcher compact />
          <ThemeToggle compact />
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("Toggle navigation menu")}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </header>

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-border bg-card/95 shadow-2xl shadow-foreground/10 backdrop-blur-xl transition-transform lg:sticky lg:top-0 lg:h-screen lg:self-start lg:translate-x-0 lg:shadow-none",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center border-b border-border px-5">
          <Link href="/dashboard">
            <BizMateLogo size="md" showSubtitle />
          </Link>
        </div>

        <div className="space-y-2 border-b border-border px-4 py-3">
          <div className="relative" ref={businessMenuRef}>
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={businessMenuOpen}
              aria-label={t("Active business: {name}. Switch business", {
                name: businessName || t("My Business"),
              })}
              onClick={() => setBusinessMenuOpen((open) => !open)}
              className={cn(
                "flex w-full cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors",
                businessMenuOpen
                  ? "border-primary/50 bg-accent/70"
                  : "border-border bg-background/70 hover:border-primary/35 hover:bg-secondary/70"
              )}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-brand">
                <Building2 className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold text-foreground">
                  {businessName || t("My Business")}
                </span>
                {activeBusiness?.business_type ? (
                  <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                    {t(activeBusiness.business_type)}
                  </span>
                ) : null}
              </span>
              <Badge variant="default">{currency}</Badge>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                  businessMenuOpen && "rotate-180"
                )}
              />
            </button>

            {businessMenuOpen ? (
              <div
                role="menu"
                aria-label={t("Switch active business")}
                className="absolute left-0 right-0 top-full z-50 mt-2 max-h-80 overflow-y-auto rounded-xl border border-border bg-card p-1.5 shadow-xl shadow-foreground/10 ring-1 ring-foreground/5"
              >
                <p className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {t("Your businesses")}
                </p>
                {businesses.map((biz) => {
                  const selected = biz.id === activeBusinessId;
                  return (
                    <button
                      key={biz.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={selected}
                      onClick={() => handleBusinessSwitch(biz.id)}
                      className={cn(
                        "flex w-full cursor-pointer items-center rounded-lg px-3 py-2.5 text-left text-xs transition-colors",
                        selected
                          ? "bg-accent font-semibold text-accent-foreground"
                          : "font-medium text-foreground hover:bg-secondary"
                      )}
                    >
                      <span className="min-w-0 truncate">{biz.business_name}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
          <Link
            href="/onboarding?new=1"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-1.5 px-1 text-xs font-medium text-brand hover:text-brand"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{copy.nav.addBusiness}</span>
          </Link>
        </div>

        <nav className="flex-1 space-y-1.5 p-3.5" aria-label={t("Main navigation")}>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-sm font-medium leading-snug transition-all",
                  active
                    ? "bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    active
                      ? "text-primary-foreground"
                      : "text-muted-foreground"
                  )}
                />
                <span>{copy.nav[item.key]}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-border p-3">
          <LanguageSwitcher />
          <ThemeToggle />
          <Button
            variant="ghost"
            className="w-full justify-start text-muted-foreground hover:text-destructive"
            onClick={() => void handleSignOut()}
            disabled={signingOut}
          >
            <LogOut className="h-4 w-4" />
            <span>{signingOut ? copy.nav.signingOut : copy.nav.signOut}</span>
          </Button>
        </div>
      </aside>

      {/* Mobile backdrop */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-30 bg-slate-950/45 backdrop-blur-md lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      {/* Main Content */}
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: UI_MOTION.entranceOffsetPx }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: UI_MOTION.entranceDurationMs / 1000, ease: "easeOut" }}
          className="mx-auto max-w-6xl space-y-6"
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}
