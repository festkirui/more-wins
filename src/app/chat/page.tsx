import ChatClient from "@/components/ChatClient";
import { getSessionUser } from "@/lib/auth";
import { listAdminMessages } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function ChatPage() {
  const user = await getSessionUser();
  const messages = user
    ? user.role === "analyst"
      ? await listAdminMessages()
      : await listAdminMessages({ userId: user.id, email: user.email })
    : [];

  return <ChatClient initialUser={user} initialMessages={messages} />;
}
