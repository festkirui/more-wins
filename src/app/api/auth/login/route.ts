import { NextRequest, NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth";
import { authenticateUser } from "@/lib/store";

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    email?: string;
    password?: string;
    demoRole?: "member" | "analyst";
  };

  if (!body.demoRole && (!(body.email ?? "").trim() || !(body.password ?? ""))) {
    return NextResponse.json(
      { error: "Email and password are required." },
      { status: 400 }
    );
  }

  const user = await authenticateUser({
    email: body.email,
    password: body.password,
    demoRole: body.demoRole,
  });

  if (!user) {
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 }
    );
  }

  await setSessionCookie(user.id);
  return NextResponse.json({ user });
}
