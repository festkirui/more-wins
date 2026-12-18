"use client";

import Link from "next/link";
import { useState } from "react";
import AuthModal from "./AuthModal";
import SiteFooter from "./SiteFooter";
import SiteHeader from "./SiteHeader";
import type { AdminChatMessage, PublicUser } from "@/lib/types";

interface ChatClientProps {
  initialUser: PublicUser | null;
  initialMessages: AdminChatMessage[];
}

export default function ChatClient({
  initialUser,
  initialMessages,
}: ChatClientProps) {
  const [user, setUser] = useState<PublicUser | null>(initialUser);
  const [messages, setMessages] = useState<AdminChatMessage[]>(initialMessages);
  const [authOpen, setAuthOpen] = useState(false);

  const [senderName, setSenderName] = useState(initialUser?.name ?? "");
  const [senderEmail, setSenderEmail] = useState(initialUser?.email ?? "");
  const [subject, setSubject] = useState("M-Pesa Payment Confirmation");
  const [messageText, setMessageText] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  async function refreshMessages(emailOverride?: string) {
    setRefreshing(true);
    try {
      const targetEmail = (emailOverride ?? senderEmail).trim();
      const query = !user && targetEmail ? `?email=${encodeURIComponent(targetEmail)}` : "";
      const res = await fetch(`/api/chat${query}`);
      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages ?? []);
      }
    } finally {
      setRefreshing(false);
    }
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senderName: user?.name ?? senderName,
          senderEmail: user?.email ?? senderEmail,
          subject,
          message: messageText,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to send message.");
        return;
      }
      setMessages(data.messages ?? []);
      setMessageText("");
      setFeedback("Message sent to the admin. Replies will appear below.");
    } finally {
      setBusy(false);
    }
  }

  async function handleUserSignedIn(signedIn: PublicUser) {
    setUser(signedIn);
    setSenderName(signedIn.name);
    setSenderEmail(signedIn.email);
    await refreshMessages(signedIn.email);
  }

  return (
    <main>
      <SiteHeader user={user} onOpenAuth={() => setAuthOpen(true)} />

      <section className="wrap subpageWrap">
        <div className="sectionHead">
          <div>
            <div className="eyebrow">DIRECT SUPPORT &amp; PAYMENT DESK</div>
            <h2>
              Contact <em>Admin.</em>
            </h2>
            <p className="muted">
              Send a message directly to the admin for M-Pesa payment confirmation
              (+254729270116), Pay After Matches access, or account support.
            </p>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <a
              href="https://t.me/surematches006"
              target="_blank"
              rel="noopener noreferrer"
              className="goldbtn"
            >
              Telegram @surematches006 <span>↗</span>
            </a>
            <Link href="/pay-after" className="login">
              Pay After Desk ↗
            </Link>
            <Link href="/#plans" className="login">
              Membership Plans ↗
            </Link>
          </div>
        </div>

        <div className="subpageGrid">
          {/* Left: Send Message Form */}
          <form onSubmit={handleSend} className="panelBox">
            <div className="panelTitle">
              <span>MESSAGE THE ADMIN</span>
              <small>DIRECT INBOX</small>
            </div>

            <div
              style={{
                marginBottom: 14,
                padding: "10px 12px",
                background: "rgba(214, 173, 97, 0.08)",
                border: "1px solid rgba(214, 173, 97, 0.45)",
                fontSize: 12,
                lineHeight: 1.5,
              }}
            >
              <strong style={{ color: "var(--gold)" }}>
                M-Pesa Safaricom: +254729270116 • Crypto (Binance ID): 94780808
              </strong>
              <div style={{ color: "#d5d9d1", marginTop: 3 }}>
                Paid via M-Pesa or Binance Transfer? Share your transaction code /
                order ID and wait for admin confirmation.
              </div>
            </div>

            {!user ? (
              <div className="formRow">
                <div className="field">
                  <label>Your Name</label>
                  <input
                    className="input"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Jordan Cole"
                    required
                  />
                </div>
                <div className="field">
                  <label>Your Email</label>
                  <input
                    className="input"
                    type="email"
                    value={senderEmail}
                    onChange={(e) => setSenderEmail(e.target.value)}
                    placeholder="jordan@example.com"
                    required
                  />
                </div>
              </div>
            ) : (
              <div className="successBox" style={{ marginBottom: 12 }}>
                Sending as <strong>{user.name}</strong> ({user.email})
              </div>
            )}

            <div className="field">
              <label>Topic</label>
              <select
                className="input"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              >
                <option value="M-Pesa Payment Confirmation">
                  M-Pesa Payment Confirmation (+254729270116)
                </option>
                <option value="Crypto Binance Transfer Confirmation">
                  Crypto Binance Transfer Confirmation (ID: 94780808)
                </option>
                <option value="Request Pay After Matches Access">
                  Request Pay After Matches Access
                </option>
                <option value="Membership & Billing">Membership &amp; Billing</option>
                <option value="General Support">General Support</option>
              </select>
            </div>

            <div className="field">
              <label>Message</label>
              <textarea
                className="textarea"
                rows={4}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="Write your message or paste your M-Pesa confirmation code..."
                required
              />
            </div>

            {error && <div className="errorBox">{error}</div>}
            {feedback && <div className="successBox">{feedback}</div>}

            <button
              type="submit"
              className="goldbtn"
              style={{ marginTop: 14 }}
              disabled={busy}
            >
              {busy ? "Sending..." : "Send Message to Admin"} <span>↗</span>
            </button>
          </form>

          {/* Right: Conversation Thread */}
          <div className="panelBox">
            <div className="panelTitle">
              <span>YOUR MESSAGES &amp; ADMIN REPLIES</span>
              <button
                type="button"
                className="ghostBtn"
                disabled={refreshing}
                onClick={() => void refreshMessages()}
              >
                {refreshing ? "Refreshing..." : "Refresh ↻"}
              </button>
            </div>

            {messages.length === 0 ? (
              <p className="muted" style={{ fontSize: 12, lineHeight: 1.6 }}>
                No messages yet. Send a message on the left to start a conversation
                with the admin.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {messages.map((m) => (
                  <div
                    key={m.id}
                    style={{
                      padding: 12,
                      background: "#0e110f",
                      border: "1px solid #242924",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        flexWrap: "wrap",
                      }}
                    >
                      <strong style={{ fontSize: 12, color: "var(--gold)" }}>
                        {m.subject}
                      </strong>
                      <span
                        className={`outcomeBadge ${
                          m.status === "replied"
                            ? "outcome-won"
                            : m.status === "read"
                              ? "outcome-void"
                              : "outcome-pending"
                        }`}
                      >
                        {m.status}
                      </span>
                    </div>
                    <p
                      style={{
                        fontSize: 12,
                        marginTop: 8,
                        lineHeight: 1.6,
                        color: "var(--ink)",
                      }}
                    >
                      {m.message}
                    </p>
                    <div style={{ fontSize: 10, color: "var(--muted)", marginTop: 4 }}>
                      Sent {new Date(m.createdAt).toLocaleString()}
                    </div>

                    {m.adminReply && (
                      <div
                        style={{
                          marginTop: 10,
                          padding: 10,
                          background: "rgba(100, 184, 130, 0.08)",
                          border: "1px solid rgba(100, 184, 130, 0.35)",
                          fontSize: 12,
                        }}
                      >
                        <div
                          style={{
                            fontSize: 9,
                            letterSpacing: 1.2,
                            color: "var(--win)",
                            fontWeight: 700,
                            marginBottom: 4,
                          }}
                        >
                          ADMIN REPLY
                        </div>
                        <div style={{ lineHeight: 1.5 }}>{m.adminReply}</div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <SiteFooter />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={handleUserSignedIn}
      />
    </main>
  );
}
