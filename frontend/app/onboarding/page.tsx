"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Building2, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/alert";

const BUSINESS_TYPES = [
  "Retail / Grocery Shop",
  "Food & Beverage / Cafe",
  "Wholesale & Distribution",
  "Services & Repairs",
  "Pharmacy / Healthcare",
  "Apparel & Textiles",
  "Other Small Business",
] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const { isConfigured } = getSupabaseConfig();

  const [businessName, setBusinessName] = React.useState("");
  const [businessType, setBusinessType] = React.useState<string>(BUSINESS_TYPES[0]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!isConfigured) {
      setError("Supabase environment variables are not configured.");
      return;
    }

    const trimmedName = businessName.trim();
    if (!trimmedName) {
      setError("Please enter your business name.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        router.push("/login");
        return;
      }

      // Ensure profile row exists in case user was created before trigger ran
      await supabase.from("profiles").upsert(
        {
          id: user.id,
          full_name:
            typeof user.user_metadata?.full_name === "string"
              ? user.user_metadata.full_name
              : "",
          email: user.email ?? "",
        },
        { onConflict: "id" }
      );

      const { error: insertError } = await supabase.from("businesses").insert({
        owner_id: user.id,
        business_name: trimmedName,
        business_type: businessType,
        currency: "LKR",
      });

      if (insertError) {
        setError(insertError.message);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create business profile.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 py-12">
      <Card className="w-full max-w-lg">
        <CardHeader className="space-y-1">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <Building2 className="h-5 w-5" />
          </div>
          <CardTitle className="pt-2 text-xl">Set up your business profile</CardTitle>
          <CardDescription>
            Tell BizMate AI about your business. All records default to Sri Lankan Rupees (LKR).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error ? <Alert variant="destructive">{error}</Alert> : null}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="businessName">Business name</Label>
              <Input
                id="businessName"
                type="text"
                required
                placeholder="e.g., Lanka Mart"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="businessType">Business type</Label>
              <select
                id="businessType"
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                {BUSINESS_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="currency">Currency</Label>
              <Input id="currency" value="LKR — Sri Lankan Rupee" disabled />
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving business...
                </>
              ) : (
                "Continue to dashboard"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
