import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";
import type { Business } from "@/types/database";

export interface UserBusinessContext {
  userId: string;
  email: string;
  fullName: string;
  business: Business;
  supabaseConfigured: boolean;
}

/**
 * Resolve the authenticated user and their primary business on the server.
 * Redirects to /login if unauthenticated, or /onboarding if no business exists yet.
 */
export async function requireUserAndBusiness(): Promise<UserBusinessContext> {
  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) {
    return {
      userId: "demo-setup-pending",
      email: "setup@bizmate.local",
      fullName: "Setup Pending",
      business: {
        id: "setup-pending",
        owner_id: "demo-setup-pending",
        business_name: "Setup Pending",
        business_type: "Retail",
        currency: "LKR",
        created_at: new Date().toISOString(),
      },
      supabaseConfigured: false,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: businesses, error: bizError } = await supabase
    .from("businesses")
    .select("*")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1);

  if (bizError) {
    throw new Error(`Unable to load business profile: ${bizError.message}`);
  }

  const business = (businesses?.[0] as Business | undefined) ?? undefined;
  if (!business) {
    redirect("/onboarding");
  }

  const fullName =
    typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : "";

  return {
    userId: user.id,
    email: user.email ?? "",
    fullName,
    business,
    supabaseConfigured: true,
  };
}
