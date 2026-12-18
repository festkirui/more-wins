import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { updateUserProfile } from "@/lib/store";
import type { OddsFormat } from "@/lib/types";

export async function GET() {
  const user = await getSessionUser();
  return NextResponse.json({ user });
}

export async function PATCH(req: NextRequest) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const body = (await req.json()) as {
    name?: string;
    oddsFormat?: OddsFormat;
    dailyAlertEnabled?: boolean;
    unitSize?: number;
    dailyStakeLimit?: number;
    toggleSavePickId?: string;
  };

  const updated = await updateUserProfile(sessionUser.id, body);

  if (!updated) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  return NextResponse.json({ user: updated });
}
