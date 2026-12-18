import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  getCatalogSnapshot,
  publishEdition,
  type PublishEditionPickInput,
} from "@/lib/store";
import { computePerformance } from "@/lib/utils";

export async function GET() {
  const catalog = await getCatalogSnapshot();
  const performance = computePerformance(catalog.editions);
  return NextResponse.json({
    todayDate: catalog.todayDate,
    editions: catalog.editions,
    performance,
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
    date: string;
    dayLabel: string;
    dateShort: string;
    analystNote: string;
    setAsToday?: boolean;
    picks: PublishEditionPickInput[];
  };

  if (!body.date || !Array.isArray(body.picks) || body.picks.length !== 3) {
    return NextResponse.json(
      { error: "An edition must include a valid date and exactly 3 selections." },
      { status: 400 }
    );
  }

  const result = await publishEdition(body);
  return NextResponse.json(
    {
      todayDate: result.todayDate,
      edition: result.edition,
      editions: result.editions,
      performance: computePerformance(result.editions),
    },
    { status: 201 }
  );
}
