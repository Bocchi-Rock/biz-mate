import * as React from "react";
import {
  Bot,
  Building2,
  ChevronDown,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Moon,
  Plus,
  Receipt,
  Settings,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import type { Business } from "@bizmate/shared";
import { api } from "@/lib/api";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import {
  DESKTOP_COPY,
  getSavedActiveBusinessId,
  saveActiveBusinessId,
  translateDesktopText,
  useDesktopLanguage,
  useDesktopTheme,
} from "@/lib/preferences";
import { AuthModal } from "@/components/AuthModal";
import { OnboardingView } from "@/components/OnboardingView";
import { DashboardTab } from "@/components/DashboardTab";
import { TransactionsTab } from "@/components/TransactionsTab";
import { CaptureTab } from "@/components/CaptureTab";
import { AssistantTab } from "@/components/AssistantTab";
import { SettingsTab } from "@/components/SettingsTab";

type TabId = "dashboard" | "transactions" | "capture" | "assistant" | "settings";

export function App() {
  const { theme, toggleTheme } = useDesktopTheme();
  const { language, setLanguage } = useDesktopLanguage();
  const copy = DESKTOP_COPY[language];
  const t = (source: string, values?: Readonly<Record<string, string | number>>) =>
    translateDesktopText(language, source, values);

  const [booting, setBooting] = React.useState(true);
  const [loadingWorkspace, setLoadingWorkspace] = React.useState(false);
  const [accessToken, setAccessToken] = React.useState<string | null>(null);
  const [businesses, setBusinesses] = React.useState<Business[]>([]);
  const [activeBusinessId, setActiveBusinessId] = React.useState<string>("");
  const [email, setEmail] = React.useState("");
  const [fullName, setFullName] = React.useState("");
  const [creatingNewBusiness, setCreatingNewBusiness] = React.useState(false);
  const [businessMenuOpen, setBusinessMenuOpen] = React.useState(false);
  const [navigationOpen, setNavigationOpen] = React.useState(false);
  const businessMenuRef = React.useRef<HTMLDivElement | null>(null);
  const [tab, setTab] = React.useState<TabId>("dashboard");

  React.useEffect(() => {
    if (!navigationOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setNavigationOpen(false);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [navigationOpen]);

  const loadWorkspace = React.useCallback(async (preferredId?: string) => {
    if (!isSupabaseConfigured) {
      setBooting(false);
      setLoadingWorkspace(false);
      return;
    }
    setLoadingWorkspace(true);
    try {
      const supabase = getSupabaseClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setAccessToken(null);
        setBusinesses([]);
        setEmail("");
        setFullName("");
        return;
      }
      const list = await api.listBusinesses(session.access_token);
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", session.user.id)
        .maybeSingle();
      if (profileError) throw profileError;
      const savedId = preferredId ?? getSavedActiveBusinessId();
      const resolved = list.find((b) => b.id === savedId) ?? list[0];
      setBusinesses(list);
      setEmail(session.user.email ?? "");
      setFullName(
        profile?.full_name ||
          (typeof session.user.user_metadata?.full_name === "string"
            ? session.user.user_metadata.full_name
            : "")
      );
      if (resolved) {
        setActiveBusinessId(resolved.id);
        saveActiveBusinessId(resolved.id);
      }
      setAccessToken(session.access_token);
    } catch {
      setAccessToken(null);
      setBusinesses([]);
    } finally {
      setBooting(false);
      setLoadingWorkspace(false);
    }
  }, []);

  React.useEffect(() => {
    void loadWorkspace();

    function handleHash() {
      const hash = window.location.hash.replace(/^#\/?/, "");
      if (
        hash === "dashboard" ||
        hash === "transactions" ||
        hash === "capture" ||
        hash === "assistant" ||
        hash === "settings"
      ) {
        setTab(hash);
      }
    }
    window.addEventListener("hashchange", handleHash);
    return () => window.removeEventListener("hashchange", handleHash);
  }, [loadWorkspace]);

  React.useEffect(() => {
    if (!businessMenuOpen) return;

    function handlePointerDown(event: MouseEvent) {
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
    if (isSupabaseConfigured) {
      await getSupabaseClient().auth.signOut();
    }
    setAccessToken(null);
    setBusinesses([]);
    setCreatingNewBusiness(false);
  }

  if (booting || loadingWorkspace) {
    return (
      <div className="flex h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand" />
        {t("Loading BizMate AI workspace...")}
      </div>
    );
  }

  if (!accessToken) {
    return (
      <AuthModal
        theme={theme}
        onToggleTheme={toggleTheme}
        language={language}
        onChangeLanguage={setLanguage}
        onAuthenticated={() => void loadWorkspace()}
      />
    );
  }

  const activeBusiness =
    businesses.find((b) => b.id === activeBusinessId) ?? businesses[0];

  if (!activeBusiness || creatingNewBusiness) {
    return (
      <OnboardingView
        theme={theme}
        onToggleTheme={toggleTheme}
        language={language}
        onChangeLanguage={setLanguage}
        token={accessToken}
        canCancel={businesses.length > 0}
        onCancel={() => setCreatingNewBusiness(false)}
        onCreated={(created) => {
          saveActiveBusinessId(created.id);
          setCreatingNewBusiness(false);
          void loadWorkspace(created.id);
        }}
      />
    );
  }

  const navItems: Array<{
    id: TabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "dashboard", label: copy.dashboard, icon: LayoutDashboard },
    { id: "transactions", label: copy.transactions, icon: Receipt },
    { id: "capture", label: copy.capture, icon: Sparkles },
    { id: "assistant", label: copy.assistant, icon: Bot },
    { id: "settings", label: copy.settings, icon: Settings },
  ];

  const page = {
    dashboard: {
      title: activeBusiness.business_name,
      description: t("Financial overview in {currency} from your confirmed business records.", {
        currency: activeBusiness.currency,
      }),
    },
    transactions: {
      title: t("Transactions"),
      description: t("Confirmed sales and expenses for {business} ({currency}).", {
        business: activeBusiness.business_name,
        currency: activeBusiness.currency,
      }),
    },
    capture: {
      title: t("Universal AI Capture"),
      description: t("Turn receipt photos or plain-text notes into structured {currency} proposals for {business}.", {
        currency: activeBusiness.currency,
        business: activeBusiness.business_name,
      }),
    },
    assistant: {
      title: t("AI Business Assistant"),
      description: t("Ask questions about {business}'s sales, expenses, and operating result.", {
        business: activeBusiness.business_name,
      }),
    },
    settings: {
      title: t("Settings & Business Profile"),
      description: t("Customize your active business details, owner profile, and multiple businesses."),
    },
  }[tab];

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 shrink-0 flex-col overflow-y-auto overscroll-contain border-r border-border bg-card/95 shadow-2xl shadow-foreground/10 backdrop-blur-xl transition-transform duration-300 lg:static lg:translate-x-0 lg:shadow-none ${
        navigationOpen ? "translate-x-0" : "-translate-x-full"
      }`}>
        <div className="flex h-16 items-center gap-3 border-b border-border px-5">
          <img
            src="/logo.png"
            alt="BizMate AI"
            width={36}
            height={36}
            className="rounded-xl shadow-xs"
          />
          <div>
            <p className="text-sm font-bold text-foreground">BizMate AI</p>
            <p className="text-xs text-muted-foreground">{t("Desktop Workspace")}</p>
          </div>
        </div>

        <div className="space-y-2 border-b border-border p-4">
          <div className="relative" ref={businessMenuRef}>
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={businessMenuOpen}
              aria-label={t("Active business: {name}. Switch business", {
                name: activeBusiness.business_name,
              })}
              onClick={() => setBusinessMenuOpen((open) => !open)}
              className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                businessMenuOpen
                  ? "border-primary/50 bg-accent/70"
                  : "border-border bg-background/70 hover:border-primary/35 hover:bg-secondary/70"
              }`}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-brand">
                <Building2 className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold text-foreground">
                  {activeBusiness.business_name}
                </span>
                <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                  {t(activeBusiness.business_type)}
                </span>
              </span>
              <span className="rounded-full border border-border bg-card px-2 py-1 text-[10px] font-bold text-muted-foreground">
                {activeBusiness.currency}
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
                  businessMenuOpen ? "rotate-180" : ""
                }`}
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
                {businesses.map((business) => {
                  const selected = business.id === activeBusiness.id;
                  return (
                    <button
                      key={business.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={selected}
                      onClick={() => {
                        setActiveBusinessId(business.id);
                        saveActiveBusinessId(business.id);
                        setBusinessMenuOpen(false);
                        setNavigationOpen(false);
                      }}
                      className={`flex w-full cursor-pointer items-center rounded-lg px-3 py-2.5 text-left text-xs transition-colors ${
                        selected
                          ? "bg-accent font-semibold text-accent-foreground"
                          : "font-medium text-foreground hover:bg-secondary"
                      }`}
                    >
                      <span className="min-w-0 truncate">{business.business_name}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => setCreatingNewBusiness(true)}
            className="flex cursor-pointer items-center gap-1.5 px-1 text-xs font-medium text-brand hover:underline"
          >
            <Plus className="h-3.5 w-3.5" />
            {copy.addBusiness}
          </button>
        </div>

        <nav className="flex-1 space-y-1.5 p-3.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setNavigationOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium leading-snug transition-all ${
                  active
                    ? "bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-border p-3.5">
          <div role="group" aria-label={t("Select language")} className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-secondary/60 p-1">
            {(
              [
                { code: "en", label: "EN" },
                { code: "si", label: "සිං" },
                { code: "ta", label: "தமி" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => setLanguage(opt.code)}
                className={`cursor-pointer rounded-lg py-1 text-xs font-semibold ${
                  language === opt.code
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-xl px-3 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span>{theme === "dark" ? t("Light theme") : t("Dark theme")}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-xl px-3 text-xs font-medium text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          >
            <LogOut className="h-4 w-4" />
            <span>{copy.signOut}</span>
          </button>
        </div>
      </aside>

      {navigationOpen ? (
        <button
          type="button"
          aria-label={t("Close navigation menu")}
          onClick={() => setNavigationOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/45 backdrop-blur-md lg:hidden"
        />
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex min-h-20 shrink-0 flex-wrap items-center justify-between gap-4 border-b border-border/80 bg-card/85 px-4 py-3 shadow-sm shadow-foreground/5 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label={t(navigationOpen ? "Close navigation menu" : "Open navigation menu")}
              aria-expanded={navigationOpen}
              onClick={() => setNavigationOpen((open) => !open)}
              className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-foreground hover:bg-secondary lg:hidden"
            >
              {navigationOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-2xl font-bold tracking-tight text-foreground">
                  {page.title}
                </h1>
                {tab === "dashboard" ? (
                  <span className="rounded-full bg-secondary px-2.5 py-1 text-xs text-secondary-foreground">
                    {t(activeBusiness.business_type)}
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{page.description}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {tab === "dashboard" ? (
              <>
                <button
                  type="button"
                  onClick={() => setTab("capture")}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-primary/90"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {copy.capture}
                </button>
                <button
                  type="button"
                  onClick={() => setTab("transactions")}
                  className="inline-flex h-9 cursor-pointer items-center rounded-xl border border-input bg-card px-3.5 text-xs font-semibold text-foreground hover:bg-secondary"
                >
                  {t("Manage transactions")}
                </button>
              </>
            ) : null}
            {tab === "transactions" ? (
              <button
                type="button"
                onClick={() => setTab("capture")}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-input bg-card px-3.5 text-xs font-semibold text-foreground hover:bg-secondary"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {copy.capture}
              </button>
            ) : null}
            {tab === "assistant" ? (
              <span className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
                {t("Verified Records")}
              </span>
            ) : null}
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-y-auto overscroll-contain p-6 lg:p-8">
          <div key={tab} className="mx-auto max-w-6xl space-y-6 motion-page-enter">

          {tab === "dashboard" ? (
            <DashboardTab
              key={activeBusiness.id}
              language={language}
              businessId={activeBusiness.id}
              currency={activeBusiness.currency}
              token={accessToken}
              onGoCapture={() => setTab("capture")}
            />
          ) : null}
          {tab === "transactions" ? (
            <TransactionsTab
              key={activeBusiness.id}
              language={language}
              businessId={activeBusiness.id}
              currency={activeBusiness.currency}
              token={accessToken}
              exportLabel={copy.exportCsv}
            />
          ) : null}
          {tab === "capture" ? (
            <CaptureTab
              key={activeBusiness.id}
              businessId={activeBusiness.id}
              currency={activeBusiness.currency}
              token={accessToken}
              language={language}
              confirmLabel={copy.confirmSave}
              confirmAllLabel={copy.confirmAll}
              onGoDashboard={() => setTab("dashboard")}
              onGoTransactions={() => setTab("transactions")}
            />
          ) : null}
          {tab === "assistant" ? (
            <AssistantTab
              key={activeBusiness.id}
              businessId={activeBusiness.id}
              businessName={activeBusiness.business_name}
              currency={activeBusiness.currency}
              token={accessToken}
              language={language}
            />
          ) : null}
          {tab === "settings" ? (
            <SettingsTab
              key={activeBusiness.id}
              language={language}
              activeBusiness={activeBusiness}
              businesses={businesses}
              token={accessToken}
              email={email}
              initialFullName={fullName}
              onReload={loadWorkspace}
              onSignOut={handleSignOut}
            />
          ) : null}
          </div>
        </main>
      </div>
    </div>
  );
}
