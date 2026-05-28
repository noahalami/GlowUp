import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe/client";
import type { Database } from "@/types/database";

export async function POST() {
  const supabase = createRouteHandlerClient<Database>({ cookies });

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Get or create the provider record
  const { data: provider } = await supabase
    .from("providers")
    .select("id, stripe_account_id")
    .eq("user_id", session.user.id)
    .single();

  if (!provider) {
    return NextResponse.json({ error: "Provider not found" }, { status: 404 });
  }

  let stripeAccountId = provider.stripe_account_id;

  // Create Stripe Connect Express account if not yet created
  if (!stripeAccountId) {
    const account = await stripe.accounts.create({
      type: "express",
      metadata: { provider_id: provider.id, user_id: session.user.id },
    });
    stripeAccountId = account.id;

    await supabase
      .from("providers")
      .update({ stripe_account_id: stripeAccountId })
      .eq("id", provider.id);
  }

  // Generate onboarding URL
  const accountLink = await stripe.accountLinks.create({
    account: stripeAccountId,
    refresh_url: `${process.env.NEXT_PUBLIC_APP_URL}/provider/onboarding?step=5&stripe=refresh`,
    return_url: `${process.env.NEXT_PUBLIC_APP_URL}/provider/onboarding?step=5&stripe=success`,
    type: "account_onboarding",
  });

  return NextResponse.json({ url: accountLink.url });
}
