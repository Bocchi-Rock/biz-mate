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
  const { copy } = useT();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);

  function handleBusinessSwitch(nextBusinessId: string) {
    if (!nextBusinessId || nextBusinessId === activeBusinessId) {
      return;
    }
    setActiveBusinessCookie(nextBusinessId);
    setMobileOpen(false);
    router.refresh();
  }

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
      <header className="material sticky top-0 z-30 flex items-center justify-between border-b border-border px-4 py-3 lg:hidden">
        <Link href="/dashboard" className="flex items-center">
          <BizMateLogo size="sm" />
        </Link>
        <div className="flex items-center gap-1.5">
          <LanguageSwitcher compact />
          <ThemeToggle compact />
          <Button
            variant="ghost"
            size="icon"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </header>

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-border bg-card transition-transform lg:static lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center border-b border-border px-5">
          <Link href="/dashboard">
            <BizMateLogo size="md" showSubtitle />
          </Link>
        </div>

        <div className="space-y-2 border-b border-border px-4 py-3">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/70 px-3 py-2">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <Building2 className="h-4 w-4 shrink-0 text-brand" />
              {businesses.length > 1 ? (
                <select
                  aria-label="Switch active business"
                  value={activeBusinessId ?? businesses[0]?.id ?? ""}
                  onChange={(e) => handleBusinessSwitch(e.target.value)}
                  className="w-full min-w-0 cursor-pointer truncate bg-transparent text-xs font-medium text-foreground focus:outline-none"
                >
                  {businesses.map((biz) => (
                    <option key={biz.id} value={biz.id}>
                      {biz.business_name} ({biz.currency})
                    </option>
                  ))}
                </select>
              ) : (
                <span className="truncate text-xs font-medium text-foreground">
                  {businessName || "My Business"}
                </span>
              )}
            </div>
            <Badge variant="default">{currency}</Badge>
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

        <nav className="flex-1 space-y-1.5 p-3.5" aria-label="Main navigation">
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
          className="fixed inset-0 z-30 bg-foreground/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      {/* Main Content */}
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-6xl space-y-6">{children}</div>
      </main>
    </div>
  );
}
