import Link from "next/link";
import { ArrowRight, CheckCircle2, Receipt, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BackendHealthBadge } from "@/components/shared/backend-health-badge";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-sm font-bold text-white">
              B
            </span>
            <span className="text-base font-semibold">BizMate AI</span>
            <Badge variant="default">LKR MVP</Badge>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Sign in
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm">Get started</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-12 sm:px-6">
        <section className="space-y-4">
          <Badge variant="default">Sri Lankan Small Business Operations</Badge>
          <h1 className="max-w-2xl text-3xl font-bold tracking-tight text-neutral-900 sm:text-4xl">
            Turn everyday receipts and notes into verified business records.
          </h1>
          <p className="max-w-2xl text-base text-neutral-600">
            Upload a supplier receipt or describe a sale in plain language. BizMate AI prepares a
            structured proposal for your review before saving anything to your books.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/register">
              <Button size="lg">
                Create business account
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/login">
              <Button variant="outline" size="lg">
                Sign in to dashboard
              </Button>
            </Link>
          </div>
        </section>

        <BackendHealthBadge />

        <section className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader>
              <Sparkles className="h-5 w-5 text-emerald-600" />
              <CardTitle className="pt-2">Universal AI Capture</CardTitle>
              <CardDescription>
                Extract amounts, dates, and categories from receipt photos or plain text.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-neutral-600">
              Every proposal stays editable until you explicitly confirm it.
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <Receipt className="h-5 w-5 text-emerald-600" />
              <CardTitle className="pt-2">Accurate LKR Ledger</CardTitle>
              <CardDescription>
                Track sales, expenses, and operating result from real PostgreSQL records.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-neutral-600">
              Exact decimal calculations with linked receipt storage.
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              <CardTitle className="pt-2">Verified AI Assistant</CardTitle>
              <CardDescription>
                Ask business questions backed strictly by approved calculation tools.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex items-center gap-2 text-sm text-neutral-600">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>Human-in-the-loop financial safety</span>
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}
