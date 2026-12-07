import { SiteFooter } from "@/components/shared/site-footer";
import { SiteHeader } from "@/components/shared/site-header";

export default function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight">Terms of Service</h1>
        <p className="text-sm text-muted-foreground">Last updated: December 2026</p>

        <section className="space-y-4 text-sm leading-relaxed text-muted-foreground">
          <p>
            Welcome to BizMate AI. By creating an account or using the BizMate AI web, desktop, or
            mobile applications, you agree to these Terms of Service.
          </p>
          <h2 className="pt-2 text-lg font-semibold text-foreground">
            1. Human-Confirmed Financial Records
          </h2>
          <p>
            BizMate AI extracts data from receipts and text notes to generate editable transaction
            proposals. You are solely responsible for reviewing and confirming the accuracy of
            amounts, dates, categories, and descriptions before saving records.
          </p>
          <h2 className="pt-2 text-lg font-semibold text-foreground">
            2. Operational Insights, Not Statutory Accounting Advice
          </h2>
          <p>
            Operating results and AI summaries reflect recorded sales minus recorded expenses in
            your workspace. They are intended for day-to-day operational visibility and do not
            constitute certified tax, audit, or statutory accounting advice.
          </p>
          <h2 className="pt-2 text-lg font-semibold text-foreground">
            3. Account &amp; Data Responsibility
          </h2>
          <p>
            You are responsible for maintaining the confidentiality of your login credentials and
            for all activity under your business profiles. Do not upload unlawful or unauthorized
            documents.
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
