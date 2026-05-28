import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { stripe } from "@/lib/stripe/client";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const body = await request.text();
  const signature = headers().get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "No signature" }, { status: 400 });
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: `Webhook error: ${msg}` }, { status: 400 });
  }

  const supabase = createAdminClient();

  switch (event.type) {
    case "payment_intent.succeeded": {
      const paymentIntent = event.data.object;
      const { provider_id, service_id, consumer_id } = paymentIntent.metadata;

      // Update booking status to confirmed
      await supabase
        .from("bookings")
        .update({ status: "confirmed" })
        .eq("stripe_deposit_intent_id", paymentIntent.id);

      console.log(
        `Payment succeeded for consumer=${consumer_id}, provider=${provider_id}, service=${service_id}`
      );
      break;
    }

    case "payment_intent.payment_failed": {
      const paymentIntent = event.data.object;

      // Release the slot — mark booking as cancelled
      await supabase
        .from("bookings")
        .update({ status: "cancelled" })
        .eq("stripe_deposit_intent_id", paymentIntent.id);

      console.log(`Payment failed for intent ${paymentIntent.id} — slot released`);
      break;
    }

    default:
      console.log(`Unhandled event type: ${event.type}`);
  }

  return NextResponse.json({ received: true });
}
