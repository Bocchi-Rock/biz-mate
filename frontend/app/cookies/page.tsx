import { SiteFooter } from "@/components/shared/site-footer";
import { SiteHeader } from "@/components/shared/site-header";

export default function CookiesPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight">Cookie Policy</h1>
        <p className="text-sm text-muted-foreground">Last updated: December 2026</p>

        <section className="space-y-4 text-sm leading-relaxed text-muted-foreground">
          <p>
            BizMate AI uses only essential cookies and local browser storage required to keep your
            workspace secure and remember your preferences. We do not use third-party advertising
            or cross-site tracking cookies.
          </p>
          <h2 className="pt-2 text-lg font-semibold text-foreground">
            1. Essential Authentication Cookies
          </h2>
          <p>
            Session cookies keep you signed in securely across protected application pages.
          </p>
          <h2 className="pt-2 text-lg font-semibold text-foreground">
            2. Workspace Preference Storage
          </h2>
          <p>
            We store your selected active business (<code className="font-mono">bizmate_active_business_id</code>),
            theme preference (<code className="font-mono">bizmate_theme</code>), and interface
            language (<code className="font-mono">bizmate_lang</code>).
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
