import type Stripe from "stripe";
import { db } from "@/lib/db";
import { getStripe } from "@/lib/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function periodEnd(subscription: Stripe.Subscription): Date | null {
  const raw = (subscription as unknown as { current_period_end?: number })
    .current_period_end;
  if (typeof raw === "number") return new Date(raw * 1000);
  const item = subscription.items?.data?.[0] as
    | { current_period_end?: number }
    | undefined;
  return item?.current_period_end
    ? new Date(item.current_period_end * 1000)
    : null;
}

async function setPlanByCustomer(
  customerId: string,
  plan: "FREE" | "PRO",
  extra: { subscriptionId?: string | null; renewsAt?: Date | null } = {},
) {
  await db.user.updateMany({
    where: { stripeCustomerId: customerId },
    data: {
      plan,
      stripeSubscriptionId: extra.subscriptionId ?? null,
      planRenewsAt: extra.renewsAt ?? null,
    },
  });
}

export async function POST(request: Request) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) {
    return new Response("Stripe webhook not configured", { status: 400 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return new Response("Missing signature", { status: 400 });
  }

  const payload = await request.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(payload, signature, secret);
  } catch (error) {
    return new Response(
      `Invalid signature: ${error instanceof Error ? error.message : "unknown"}`,
      { status: 400 },
    );
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.mode !== "subscription" || !session.customer) break;
        const userId =
          session.client_reference_id ?? session.metadata?.userId ?? null;
        const customerId =
          typeof session.customer === "string"
            ? session.customer
            : session.customer.id;
        if (userId) {
          await db.user.update({
            where: { id: userId },
            data: {
              plan: "PRO",
              stripeCustomerId: customerId,
              stripeSubscriptionId:
                typeof session.subscription === "string"
                  ? session.subscription
                  : session.subscription?.id ?? null,
            },
          });
        } else {
          await setPlanByCustomer(customerId, "PRO");
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId =
          typeof subscription.customer === "string"
            ? subscription.customer
            : subscription.customer.id;
        const active = ["active", "trialing"].includes(subscription.status);
        await setPlanByCustomer(customerId, active ? "PRO" : "FREE", {
          subscriptionId: subscription.id,
          renewsAt: active ? periodEnd(subscription) : null,
        });
        break;
      }
      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId =
          typeof subscription.customer === "string"
            ? subscription.customer
            : subscription.customer.id;
        await setPlanByCustomer(customerId, "FREE");
        break;
      }
      default:
        break;
    }
    return Response.json({ received: true });
  } catch (error) {
    console.error("[stripe] webhook handling failed", error);
    return new Response("Webhook handler failed", { status: 500 });
  }
}
