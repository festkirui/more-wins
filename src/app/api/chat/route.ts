import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createAdminMessage, listAdminMessages } from "@/lib/store";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();

  if (user?.role === "analyst") {
    const messages = await listAdminMessages();
    return NextResponse.json({ messages });
  }

  if (user) {
    const messages = await listAdminMessages({
      userId: user.id,
      email: user.email,
    });
    return NextResponse.json({ messages });
  }

  const email = req.nextUrl.searchParams.get("email")?.trim().toLowerCase();
  if (email) {
    const messages = await listAdminMessages({ email });
    return NextResponse.json({ messages });
  }

  return NextResponse.json({ messages: [] });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  const body = (await req.json()) as {
    senderName?: string;
    senderEmail?: string;
    subject?: string;
    message?: string;
  };

  const senderName = (user?.name ?? body.senderName ?? "").trim();
  const senderEmail = (user?.email ?? body.senderEmail ?? "").trim().toLowerCase();
  const subject = (body.subject ?? "General Support").trim();
  const message = (body.message ?? "").trim();

  if (!senderName || !senderEmail || !senderEmail.includes("@")) {
    return NextResponse.json(
      { error: "Please provide a valid name and email address." },
      { status: 400 }
    );
  }

  if (!message) {
    return NextResponse.json(
      { error: "Please enter a message for the admin." },
      { status: 400 }
    );
  }

  const created = await createAdminMessage({
    userId: user?.id,
    senderName,
    senderEmail,
    subject,
    message,
  });

  const messages =
    user?.role === "analyst"
      ? await listAdminMessages()
      : await listAdminMessages({
          userId: user?.id,
          email: senderEmail,
        });

  return NextResponse.json({ created, messages }, { status: 201 });
}
