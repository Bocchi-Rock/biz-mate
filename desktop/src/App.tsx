import * as React from "react";
import {
  Bot,
  Building2,
  LayoutDashboard,
  Loader2,
  LogOut,
  Moon,
  Plus,
  Receipt,
  Settings,
  Sparkles,
  Sun,
} from "lucide-react";
import type { Business } from "@bizmate/shared";
import { api } from "@/lib/api";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import {
  DESKTOP_COPY,
  getSavedActiveBusinessId,
  saveActiveBusinessId,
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

  const [booting, setBooting] = React.useState(true);
  const [loadingWorkspace, setLoadingWorkspace] = React.useState(false);
  const [accessToken, setAccessToken] = React.useState<string | null>(null);
  const [businesses, setBusinesses] = React.useState<Business[]>([]);
  const [activeBusinessId, setActiveBusinessId] = React.useState<string>("");
  const [creatingNewBusiness, setCreatingNewBusiness] = React.useState(false);
  const [tab, setTab] = React.useState<TabId>("dashboard");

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
        return;
      }
      const list = await api.listBusinesses(session.access_token);
      const savedId = preferredId ?? getSavedActiveBusinessId();
      const resolved = list.find((b) => b.id === savedId) ?? list[0];
      setBusinesses(list);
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
        Loading BizMate AI workspace...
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

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      <aside className="flex w-72 shrink-0 flex-col overflow-y-auto overscroll-contain border-r border-border bg-card">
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
            <p className="text-xs text-muted-foreground">Desktop Workspace</p>
          </div>
        </div>

        <div className="space-y-2 border-b border-border p-4">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background/70 px-3 py-2">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <Building2 className="h-4 w-4 shrink-0 text-brand" />
              <select
                aria-label="Switch business"
                value={activeBusiness.id}
                onChange={(e) => {
                  setActiveBusinessId(e.target.value);
                  saveActiveBusinessId(e.target.value);
                }}
                className="w-full min-w-0 cursor-pointer truncate bg-transparent text-xs font-semibold text-foreground outline-none"
              >
                {businesses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.business_name} ({b.currency})
                  </option>
                ))}
              </select>
            </div>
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
                onClick={() => setTab(item.id)}
                className={`flex w-full cursor-pointer items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-all ${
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
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-secondary/60 p-1">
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
            <span>{theme === "dark" ? "Light theme" : "Dark theme"}</span>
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

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-card/85 px-6 backdrop-blur-md">
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold text-foreground">
              {activeBusiness.business_name}
            </h1>
            <p className="truncate text-xs text-muted-foreground">
              {activeBusiness.business_type} · {activeBusiness.currency}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {tab !== "capture" ? (
              <button
                type="button"
                onClick={() => setTab("capture")}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-primary/90"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {copy.capture}
              </button>
            ) : null}
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-y-auto overscroll-contain p-6 lg:p-8">
          <div className="mx-auto max-w-5xl space-y-6">

          {tab === "dashboard" ? (
            <DashboardTab
              key={activeBusiness.id}
              businessId={activeBusiness.id}
              currency={activeBusiness.currency}
              token={accessToken}
              onGoCapture={() => setTab("capture")}
            />
          ) : null}
          {tab === "transactions" ? (
            <TransactionsTab
              key={activeBusiness.id}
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
              activeBusiness={activeBusiness}
              businesses={businesses}
              token={accessToken}
              onReload={loadWorkspace}
            />
          ) : null}
          </div>
        </main>
      </div>
    </div>
  );
}
