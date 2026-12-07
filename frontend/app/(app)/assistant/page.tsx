import { requireUserAndBusiness } from "@/lib/business";
import { AssistantClient } from "@/components/assistant/assistant-client";
import { Badge } from "@/components/ui/badge";
import { LocalizedPageHeader, LocalizedText } from "@/components/shared/localized-page-header";

export default async function AssistantPage() {
  const { business } = await requireUserAndBusiness();

  return (
    <div className="space-y-6">
      <LocalizedPageHeader
        title="AI Business Assistant"
        description="Ask questions about {business}'s sales, expenses, and operating result."
        values={{ business: business.business_name }}
        badge={<Badge variant="default"><LocalizedText source="Verified Records" /></Badge>}
      />

      <AssistantClient
        key={business.id}
        businessId={business.id}
        businessName={business.business_name}
        currency={business.currency}
      />
    </div>
  );
}
