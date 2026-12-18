import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createTrackedBet, deleteTrackedBet } from "@/lib/store";

export async function POST(req: NextRequest) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Please sign in to log bets." }, { status: 401 });
  }

  const body = (await req.json()) as {
    pickId: string;
    stake: number;
  };

  const stake = Number(body.stake);
  if (!body.pickId || !Number.isFinite(stake) || stake <= 0) {
    return NextResponse.json({ error: "Provide a valid stake amount." }, { status: 400 });
  }

  const result = await createTrackedBet(sessionUser.id, body.pickId, stake);

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({ user: result.user }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const betId = req.nextUrl.searchParams.get("betId");
  if (!betId) {
    return NextResponse.json({ error: "betId is required." }, { status: 400 });
  }

  const updated = await deleteTrackedBet(sessionUser.id, betId);

  if (!updated) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  return NextResponse.json({ user: updated });
}
