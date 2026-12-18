import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  createPayAfterMatch,
  listPayAfterMatches,
  listPayAfterPayments,
  listUsersForPayAfterAdmin,
} from "@/lib/store";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  if (user.role === "analyst") {
    const [matches, payments, users] = await Promise.all([
      listPayAfterMatches(),
      listPayAfterPayments(),
      listUsersForPayAfterAdmin(),
    ]);
    return NextResponse.json({
      hasAccess: true,
      matches,
      payments,
      users,
    });
  }

  if (!user.payAfterAccess) {
    return NextResponse.json({
      hasAccess: false,
      matches: [],
      payments: [],
    });
  }

  const [matches, payments] = await Promise.all([
    listPayAfterMatches(),
    listPayAfterPayments(user.id),
  ]);

  return NextResponse.json({
    hasAccess: true,
    matches,
    payments,
  });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "analyst") {
    return NextResponse.json(
      { error: "Analyst authorization required." },
      { status: 403 }
    );
  }

  const body = (await req.json()) as {
    matchDate?: string;
    league?: string;
    time?: string;
    home?: string;
    away?: string;
    market?: string;
    odds?: number;
    fee?: number;
    confidence?: number;
    analystNote?: string;
  };

  if (
    !body.matchDate?.trim() ||
    !body.league?.trim() ||
    !body.time?.trim() ||
    !body.home?.trim() ||
    !body.away?.trim() ||
    !body.market?.trim() ||
    !Number.isFinite(Number(body.odds)) ||
    Number(body.odds) <= 1 ||
    !Number.isFinite(Number(body.fee)) ||
    Number(body.fee) <= 0
  ) {
    return NextResponse.json(
      {
        error:
          "Provide valid match date, league, kickoff time, teams, market, odds (> 1.0), and fee (> 0).",
      },
      { status: 400 }
    );
  }

  const match = await createPayAfterMatch({
    matchDate: body.matchDate.trim(),
    league: body.league.trim(),
    time: body.time.trim(),
    home: body.home.trim(),
    away: body.away.trim(),
    market: body.market.trim(),
    odds: Number(body.odds),
    fee: Number(body.fee),
    confidence: Number(body.confidence ?? 80),
    analystNote: body.analystNote?.trim() || "High-conviction pay-after selection.",
  });

  const matches = await listPayAfterMatches();
  return NextResponse.json({ match, matches }, { status: 201 });
}
