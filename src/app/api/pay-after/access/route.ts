import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  listUsersForPayAfterAdmin,
  setUserPayAfterAccess,
} from "@/lib/store";

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== "analyst") {
    return NextResponse.json(
      { error: "Analyst authorization required." },
      { status: 403 }
    );
  }

  const users = await listUsersForPayAfterAdmin();
  return NextResponse.json({ users });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "analyst") {
    return NextResponse.json(
      { error: "Analyst authorization required." },
      { status: 403 }
    );
  }

  const body = (await req.json()) as {
    userId?: string;
    payAfterAccess?: boolean;
  };

  if (!body.userId || typeof body.payAfterAccess !== "boolean") {
    return NextResponse.json(
      { error: "userId and payAfterAccess boolean are required." },
      { status: 400 }
    );
  }

  const updated = await setUserPayAfterAccess(body.userId, body.payAfterAccess);
  if (!updated) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  const users = await listUsersForPayAfterAdmin();
  return NextResponse.json({ updatedUser: updated, users });
}
