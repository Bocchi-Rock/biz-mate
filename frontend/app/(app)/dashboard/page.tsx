import Link from "next/link";
import { Sparkles } from "lucide-react";
import { requireUserAndBusiness } from "@/lib/business";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { LocalizedPageHeader, LocalizedText } from "@/components/shared/localized-page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default async function DashboardPage() {
  const { business } = await requireUserAndBusiness();

  return (
    <div className="space-y-6">
      <LocalizedPageHeader
        title={business.business_name}
        translateTitle={false}
        description="Financial overview in {currency} from your confirmed business records."
        values={{ currency: business.currency }}
        badge={<Badge variant="neutral"><LocalizedText source={business.business_type} /></Badge>}
        action={
          <div className="flex items-center gap-2">
          <Link href="/capture">
            <Button>
              <Sparkles className="h-4 w-4" />
              <LocalizedText source="AI Capture" />
            </Button>
          </Link>
          <Link href="/transactions">
            <Button variant="outline"><LocalizedText source="Manage transactions" /></Button>
          </Link>
          </div>
        }
      />

      <DashboardClient
        key={business.id}
        businessId={business.id}
        currency={business.currency}
      />
    </div>
  );
}
