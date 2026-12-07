import { requireUserAndBusiness } from "@/lib/business";
import { UniversalAiCapture } from "@/components/capture/universal-ai-capture";
import { LocalizedPageHeader } from "@/components/shared/localized-page-header";

export default async function CapturePage() {
  const { business } = await requireUserAndBusiness();

  return (
    <div className="space-y-6">
      <LocalizedPageHeader
        title="Universal AI Capture"
        description="Turn receipt photos or plain-text notes into structured {currency} proposals for {business}."
        values={{ currency: business.currency, business: business.business_name }}
      />

      <UniversalAiCapture
        key={business.id}
        businessId={business.id}
        currency={business.currency}
      />
    </div>
  );
}
