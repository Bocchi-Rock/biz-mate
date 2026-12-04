import { requireUserAndBusiness } from "@/lib/business";
import { BackendHealthBadge } from "@/components/shared/backend-health-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function SettingsPage() {
  const { email, fullName, business } = await requireUserAndBusiness();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
          Settings & Business Profile
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          Review your account and active business configuration.
        </p>
      </div>

      <BackendHealthBadge />

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Business Details</CardTitle>
            <CardDescription>Stored in Supabase with owner-level isolation.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between border-b border-neutral-100 pb-2">
              <span className="text-neutral-500">Business Name</span>
              <span className="font-medium text-neutral-900">{business.business_name}</span>
            </div>
            <div className="flex justify-between border-b border-neutral-100 pb-2">
              <span className="text-neutral-500">Business Type</span>
              <span className="font-medium text-neutral-900">{business.business_type}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Default Currency</span>
              <Badge variant="default">{business.currency}</Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Owner Account</CardTitle>
            <CardDescription>Authenticated via Supabase Auth.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between border-b border-neutral-100 pb-2">
              <span className="text-neutral-500">Full Name</span>
              <span className="font-medium text-neutral-900">{fullName || "Not set"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Email</span>
              <span className="font-medium text-neutral-900">{email}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
