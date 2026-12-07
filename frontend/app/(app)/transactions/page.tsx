import Link from "next/link";
import { Sparkles } from "lucide-react";
import { requireUserAndBusiness } from "@/lib/business";
import { TransactionsClient } from "@/components/transactions/transactions-client";
import { LocalizedPageHeader, LocalizedText } from "@/components/shared/localized-page-header";
import { Button } from "@/components/ui/button";

export default async function TransactionsPage() {
  const { business } = await requireUserAndBusiness();

  return (
    <div className="space-y-6">
      <LocalizedPageHeader
        title="Transactions"
        description="Confirmed sales and expenses for {business} ({currency})."
        values={{ business: business.business_name, currency: business.currency }}
        action={
          <Link href="/capture">
            <Button variant="outline">
              <Sparkles className="h-4 w-4 text-brand" />
              <LocalizedText source="AI Capture" />
            </Button>
          </Link>
        }
      />

      <TransactionsClient
        key={business.id}
        businessId={business.id}
        currency={business.currency}
      />
    </div>
  );
}
