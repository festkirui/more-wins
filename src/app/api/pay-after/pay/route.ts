import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  listPayAfterPayments,
  recordPayAfterPayment,
} from "@/lib/store";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const body = (await req.json()) as {
    matchId?: string;
    userId?: string;
  };

  if (!body.matchId) {
    return NextResponse.json(
      { error: "matchId is required." },
      { status: 400 }
    );
  }

  const targetUserId =
    user.role === "analyst" && body.userId ? body.userId : user.id;

  if (user.role !== "analyst" && !user.payAfterAccess) {
    return NextResponse.json(
      { error: "Pay-after access has not been opened for your account." },
      { status: 403 }
    );
  }

  const result = await recordPayAfterPayment(body.matchId, targetUserId);
  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  const payments = await listPayAfterPayments(
    user.role === "analyst" ? undefined : user.id
  );
  return NextResponse.json({ payment: result.payment, payments });
}
