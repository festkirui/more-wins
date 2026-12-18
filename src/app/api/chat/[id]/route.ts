import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  listAdminMessages,
  markAdminMessageRead,
  replyAdminMessage,
} from "@/lib/store";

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
    adminReply?: string;
    markRead?: boolean;
  };

  if (body.adminReply && body.adminReply.trim()) {
    const updated = await replyAdminMessage(id, body.adminReply);
    if (!updated) {
      return NextResponse.json({ error: "Message not found." }, { status: 404 });
    }
    const messages = await listAdminMessages();
    return NextResponse.json({ message: updated, messages });
  }

  if (body.markRead) {
    const updated = await markAdminMessageRead(id);
    if (!updated) {
      return NextResponse.json({ error: "Message not found." }, { status: 404 });
    }
    const messages = await listAdminMessages();
    return NextResponse.json({ message: updated, messages });
  }

  return NextResponse.json(
    { error: "Provide adminReply or markRead." },
    { status: 400 }
  );
}
