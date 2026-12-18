import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  adminUpdateUserMembership,
  listAllUsersForAdmin,
} from "@/lib/store";
import type { MembershipTier } from "@/lib/types";

const VALID_TIERS: MembershipTier[] = ["none", "daily", "weekly", "monthly"];

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== "analyst") {
    return NextResponse.json(
      { error: "Analyst authorization required." },
      { status: 403 }
    );
  }

  const users = await listAllUsersForAdmin();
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
    tier?: MembershipTier;
    payAfterAccess?: boolean;
    role?: "member" | "analyst";
  };

  if (!body.userId) {
    return NextResponse.json({ error: "userId is required." }, { status: 400 });
  }
  if (body.tier !== undefined && !VALID_TIERS.includes(body.tier)) {
    return NextResponse.json({ error: "Invalid tier." }, { status: 400 });
  }

  const updated = await adminUpdateUserMembership(body.userId, {
    tier: body.tier,
    payAfterAccess: body.payAfterAccess,
    role: body.role,
  });

  if (!updated) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  const users = await listAllUsersForAdmin();
  return NextResponse.json({ updatedUser: updated, users });
}
