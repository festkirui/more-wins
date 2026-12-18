import { NextRequest, NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth";
import { registerUser } from "@/lib/store";

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    name?: string;
    email?: string;
    password?: string;
  };

  const name = (body.name ?? "").trim();
  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";

  if (!name || !email || password.length < 6) {
    return NextResponse.json(
      { error: "Provide name, valid email, and a password of at least 6 characters." },
      { status: 400 }
    );
  }

  const outcome = await registerUser({ name, email, password });

  if ("error" in outcome) {
    return NextResponse.json({ error: outcome.error }, { status: 409 });
  }

  await setSessionCookie(outcome.user.id);
  return NextResponse.json({ user: outcome.user }, { status: 201 });
}
