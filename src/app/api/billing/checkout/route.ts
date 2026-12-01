import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ApiError, jsonError } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { getStripe, stripeConfig } from "@/lib/stripe";
import { getAppUrl } from "@/lib/utils";

export async function POST() {
  try {
    const user = await getCurrentUser();
    if (!user) throw new ApiError(401, "Authentification requise.");

    const limit = rateLimit(`billing:${user.id}`, 5, 60_000);
    if (!limit.ok) throw new ApiError(429, "Trop de requêtes, patientez.");

    const config = stripeConfig();
    const stripe = getStripe();
    if (!stripe || !config.priceId) {
      throw new ApiError(
        400,
        "Stripe n'est pas configuré sur ce serveur. Renseignez STRIPE_SECRET_KEY et STRIPE_PRO_PRICE_ID.",
        "STRIPE_NOT_CONFIGURED",
      );
    }
    if (user.plan === "PRO") {
      throw new ApiError(400, "Vous êtes déjà abonné au plan Pro.", "ALREADY_PRO");
    }

    const record = await db.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { id: true, email: true, stripeCustomerId: true },
    });

    let customerId = record.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: record.email,
        metadata: { userId: record.id },
      });
      customerId = customer.id;
      await db.user.update({
        where: { id: record.id },
        data: { stripeCustomerId: customerId },
      });
    }

    const appUrl = getAppUrl();
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      line_items: [{ price: config.priceId, quantity: 1 }],
      success_url: `${appUrl}/billing?success=1`,
      cancel_url: `${appUrl}/billing?canceled=1`,
      client_reference_id: record.id,
      metadata: { userId: record.id },
      subscription_data: { metadata: { userId: record.id } },
      allow_promotion_codes: true,
    });

    return NextResponse.json({ url: session.url });
  } catch (error) {
    return jsonError(error);
  }
}
