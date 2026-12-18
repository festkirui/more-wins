import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  deletePayAfterMatch,
  listPayAfterMatches,
  settlePayAfterMatch,
} from "@/lib/store";
import type { PickOutcome } from "@/lib/types";

const VALID_OUTCOMES: PickOutcome[] = ["pending", "won", "lost", "void"];

export async function PATCH(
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
    outcome?: PickOutcome;
    finalScore?: string;
  };

  if (!body.outcome || !VALID_OUTCOMES.includes(body.outcome)) {
    return NextResponse.json(
      { error: "Invalid settlement outcome." },
      { status: 400 }
    );
  }

  const updated = await settlePayAfterMatch(id, body.outcome, body.finalScore);
  if (!updated) {
    return NextResponse.json(
      { error: "Pay-after match not found." },
      { status: 404 }
    );
  }

  const matches = await listPayAfterMatches();
  return NextResponse.json({ match: updated, matches });
}

export async function DELETE(
  _req: NextRequest,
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
  const deleted = await deletePayAfterMatch(id);
  if (!deleted) {
    return NextResponse.json(
      { error: "Pay-after match not found." },
      { status: 404 }
    );
  }

  const matches = await listPayAfterMatches();
  return NextResponse.json({ matches });
}
