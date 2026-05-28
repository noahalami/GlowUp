import Stripe from "stripe";

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2024-06-20",
  typescript: true,
});

// Platform fee: 10% of total booking
export const PLATFORM_FEE_PERCENT = 10;

export function calculateApplicationFee(totalCents: number): number {
  return Math.round(totalCents * (PLATFORM_FEE_PERCENT / 100));
}
