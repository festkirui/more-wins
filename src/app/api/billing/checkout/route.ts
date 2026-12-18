import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, setSessionCookie } from "@/lib/auth";
import {
  cancelMembership,
  checkoutMembership,
  getSiteSettings,
} from "@/lib/store";
import type { MembershipTier } from "@/lib/types";

export async function POST(req: NextRequest) {
  const [sessionUser, siteSettings] = await Promise.all([
    getSessionUser(),
    getSiteSettings(),
  ]);
  const PLAN_PRICES: Record<
    Exclude<MembershipTier, "none">,
    { name: string; price: number; days: number }
  > = {
    daily: { name: "Daily Pass", price: siteSettings.dailyPrice, days: 1 },
    weekly: { name: "Weekly Access", price: siteSettings.weeklyPrice, days: 7 },
    monthly: { name: "Monthly Access", price: siteSettings.monthlyPrice, days: 30 },
  };
  const body = (await req.json()) as {
    planId: Exclude<MembershipTier, "none">;
    promoCode?: string;
    paymentMethod?: string;
    guestName?: string;
    guestEmail?: string;
    guestPassword?: string;
  };

  const plan = PLAN_PRICES[body.planId];
  if (!plan) {
    return NextResponse.json({ error: "Invalid membership plan." }, { status: 400 });
  }

  const normalizedPromo = (body.promoCode ?? "").trim().toUpperCase();
  const discount = normalizedPromo === "DISCIPLINE20" ? 0.2 : 0;
  const finalAmount = Number((plan.price * (1 - discount)).toFixed(2));

  const result = await checkoutMembership({
    sessionUserId: sessionUser?.id,
    planId: body.planId,
    planName: plan.name,
    amount: finalAmount,
    days: plan.days,
    promoCode: discount > 0 ? normalizedPromo : undefined,
    paymentMethod: body.paymentMethod?.trim() || "Card •••• 4242",
    guestName: body.guestName,
    guestEmail: body.guestEmail,
    guestPassword: body.guestPassword,
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  await setSessionCookie(result.user.id);
  return NextResponse.json({ user: result.user });
}

export async function DELETE() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const updated = await cancelMembership(sessionUser.id);

  if (!updated) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  return NextResponse.json({ user: updated });
}
