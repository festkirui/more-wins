import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { settlePick } from "@/lib/store";
import type { PickOutcome } from "@/lib/types";
import { computePerformance } from "@/lib/utils";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.role !== "analyst") {
    return NextResponse.json(
      { error: "Analyst authorization required." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const body = (await req.json()) as {
    outcome: PickOutcome;
    finalScore?: string;
  };

  if (!["pending", "won", "lost", "void"].includes(body.outcome)) {
    return NextResponse.json({ error: "Invalid outcome value." }, { status: 400 });
  }

  const result = await settlePick(id, body.outcome, body.finalScore);

  if (!result) {
    return NextResponse.json({ error: "Selection not found." }, { status: 404 });
  }

  return NextResponse.json({
    updatedPickId: result.updatedPickId,
    editionDate: result.editionDate,
    editions: result.editions,
    performance: computePerformance(result.editions),
  });
}
