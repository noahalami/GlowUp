import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { stripe, calculateApplicationFee } from "@/lib/stripe/client";
import type { Database } from "@/types/database";

export async function POST(request: Request) {
  const supabase = createRouteHandlerClient<Database>({ cookies });

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { provider_id, service_id, deposit_cents } = await request.json();

  if (!provider_id || !service_id || !deposit_cents) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  // Get provider's Stripe account
  const { data: provider, error: providerError } = await supabase
    .from("providers")
    .select("stripe_account_id, stripe_onboarded")
    .eq("id", provider_id)
    .single();

  if (providerError || !provider) {
    return NextResponse.json({ error: "Provider not found" }, { status: 404 });
  }

  if (!provider.stripe_account_id || !provider.stripe_onboarded) {
    return NextResponse.json(
      { error: "Provider has not completed Stripe onboarding" },
      { status: 400 }
    );
  }

  const applicationFee = calculateApplicationFee(deposit_cents);

  const paymentIntent = await stripe.paymentIntents.create({
    amount: deposit_cents,
    currency: "usd",
    automatic_payment_methods: { enabled: true },
    application_fee_amount: applicationFee,
    transfer_data: {
      destination: provider.stripe_account_id,
    },
    metadata: {
      consumer_id: session.user.id,
      provider_id,
      service_id,
    },
  });

  return NextResponse.json({ client_secret: paymentIntent.client_secret });
}
