import { SiteFooter } from "@/components/shared/site-footer";
import { SiteHeader } from "@/components/shared/site-header";

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight">Privacy Policy</h1>
        <p className="text-sm text-muted-foreground">Last updated: December 2026</p>

        <section className="space-y-4 text-sm leading-relaxed text-muted-foreground">
          <p>
            BizMate AI respects your privacy and protects your business financial records and
            uploaded receipts.
          </p>
          <h2 className="pt-2 text-lg font-semibold text-foreground">
            1. Information We Collect
          </h2>
          <p>
            We store your account details (name and email), business profiles, confirmed sales and
            expense records, and receipt images/PDFs you upload for extraction.
          </p>
          <h2 className="pt-2 text-lg font-semibold text-foreground">
            2. How We Use Your Data
          </h2>
          <p>
            Your records are used strictly to display your financial summaries, link receipts to
            confirmed transactions, and generate answers to your questions in the AI Assistant.
            Business data is isolated per owner account.
          </p>
          <h2 className="pt-2 text-lg font-semibold text-foreground">
            3. Private Receipt Storage &amp; Deletion
          </h2>
          <p>
            Uploaded receipts are stored privately and accessed only via short-lived signed links
            authorized for your account. You can delete individual transactions, discard
            unconfirmed uploads, or permanently delete a secondary business from Settings.
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
