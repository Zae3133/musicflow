import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ApiError, jsonError } from "@/lib/http";
import { getStripe } from "@/lib/stripe";
import { getAppUrl } from "@/lib/utils";

export async function POST() {
  try {
    const user = await getCurrentUser();
    if (!user) throw new ApiError(401, "Authentification requise.");

    const stripe = getStripe();
    if (!stripe) {
      throw new ApiError(
        400,
        "Stripe n'est pas configuré sur ce serveur.",
        "STRIPE_NOT_CONFIGURED",
      );
    }

    const record = await db.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { stripeCustomerId: true },
    });
    if (!record.stripeCustomerId) {
      throw new ApiError(
        400,
        "Aucun abonnement Stripe associé à ce compte.",
        "NO_CUSTOMER",
      );
    }

    const session = await stripe.billingPortal.sessions.create({
      customer: record.stripeCustomerId,
      return_url: `${getAppUrl()}/billing`,
    });
    return NextResponse.json({ url: session.url });
  } catch (error) {
    return jsonError(error);
  }
}
