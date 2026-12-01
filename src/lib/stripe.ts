import Stripe from "stripe";

let cached: Stripe | null = null;

export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  if (!cached) {
    cached = new Stripe(key, { typescript: true });
  }
  return cached;
}

export function stripeConfig() {
  return {
    configured: Boolean(
      process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRO_PRICE_ID,
    ),
    webhookConfigured: Boolean(process.env.STRIPE_WEBHOOK_SECRET),
    priceId: process.env.STRIPE_PRO_PRICE_ID ?? null,
  };
}
