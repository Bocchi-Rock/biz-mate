import { requireUserAndBusiness } from "@/lib/business";
import { BackendHealthBadge } from "@/components/shared/backend-health-badge";
import { SettingsClient } from "@/components/settings/settings-client";
import { LocalizedPageHeader } from "@/components/shared/localized-page-header";

export default async function SettingsPage() {
  const { email, fullName, business, businesses } = await requireUserAndBusiness();

  return (
    <div className="space-y-6">
      <LocalizedPageHeader
        title="Settings & Business Profile"
        description="Customize your active business details, owner profile, and multiple businesses."
      />

      <BackendHealthBadge />

      <SettingsClient
        key={business.id}
        activeBusiness={business}
        businesses={businesses}
        email={email}
        initialFullName={fullName}
      />
    </div>
  );
}
