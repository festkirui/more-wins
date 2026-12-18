"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import AuthModal from "./AuthModal";
import SiteFooter from "./SiteFooter";
import SiteHeader from "./SiteHeader";
import type {
  PayAfterMatch,
  PayAfterPayment,
  PublicUser,
} from "@/lib/types";
import { formatOdds } from "@/lib/utils";

interface PayAfterClientProps {
  initialUser: PublicUser | null;
  initialHasAccess: boolean;
  initialMatches: PayAfterMatch[];
  initialPayments: PayAfterPayment[];
}

export default function PayAfterClient({
  initialUser,
  initialHasAccess,
  initialMatches,
  initialPayments,
}: PayAfterClientProps) {
  const [user, setUser] = useState<PublicUser | null>(initialUser);
  const [hasAccess, setHasAccess] = useState<boolean>(initialHasAccess);
  const [matches, setMatches] = useState<PayAfterMatch[]>(initialMatches);
  const [payments, setPayments] = useState<PayAfterPayment[]>(initialPayments);
  const [authOpen, setAuthOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  async function refreshPayAfterState() {
    setRefreshing(true);
    setError("");
    try {
      const [meRes, paRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/pay-after"),
      ]);
      if (meRes.ok) {
        const meData = await meRes.json();
        if (meData.user) setUser(meData.user);
      }
      if (paRes.ok) {
        const paData = await paRes.json();
        setHasAccess(Boolean(paData.hasAccess));
        setMatches(paData.matches ?? []);
        setPayments(paData.payments ?? []);
      }
    } finally {
      setRefreshing(false);
    }
  }

  async function handleUserSignedIn(nextUser: PublicUser) {
    setUser(nextUser);
    await refreshPayAfterState();
  }

  async function handlePayMatch(matchId: string) {
    setBusyId(matchId);
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/pay-after/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matchId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to record payment.");
        return;
      }
      setPayments(data.payments ?? []);
      setFeedback("Payment recorded. Thank you for settling your winning match.");
    } finally {
      setBusyId(null);
    }
  }

  const paidByMatchId = useMemo(() => {
    const map = new Map<string, PayAfterPayment>();
    for (const p of payments) {
      if (!user || p.userId === user.id) {
        map.set(p.matchId, p);
      }
    }
    return map;
  }, [payments, user]);

  const summary = useMemo(() => {
    let pendingCount = 0;
    let wonCount = 0;
    let dueAmount = 0;
    let paidAmount = 0;

    for (const m of matches) {
      if (m.outcome === "pending") pendingCount += 1;
      if (m.outcome === "won") {
        wonCount += 1;
        const paid = paidByMatchId.get(m.id);
        if (paid) {
          paidAmount += paid.amount;
        } else {
          dueAmount += m.fee;
        }
      }
    }

    return { pendingCount, wonCount, dueAmount, paidAmount };
  }, [matches, paidByMatchId]);

  const oddsFormat = user?.oddsFormat ?? "decimal";

  return (
    <main>
      <SiteHeader user={user} onOpenAuth={() => setAuthOpen(true)} />

      <section className="wrap subpageWrap">
        <div className="sectionHead">
          <div>
            <div className="eyebrow">PRIVATE PAY-AFTER DESK</div>
            <h2>
              Pay After <em>Matches.</em>
            </h2>
            <p className="muted">
              Admin-opened access to high-conviction selections. Zero upfront
              charge — you only settle the match fee after a winning result.
            </p>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {user?.role === "analyst" && (
              <Link href="/admin" className="login">
                Manage in Analyst Desk ↗
              </Link>
            )}
            <Link href="/member" className="login">
              Member Portal ↗
            </Link>
          </div>
        </div>

        {!user ? (
          <div className="panelBox" style={{ marginTop: 28, maxWidth: 560 }}>
            <div className="eyebrow">AUTHENTICATION REQUIRED</div>
            <h3 style={{ font: "700 24px Manrope, sans-serif", margin: "10px 0" }}>
              Sign in to view Pay After access
            </h3>
            <p className="muted" style={{ lineHeight: 1.7 }}>
              Pay After Matches are opened per member by the admin. Sign in with
              your account to check whether access has been enabled for you.
            </p>
            <div style={{ display: "flex", gap: 12, marginTop: 18 }}>
              <button
                type="button"
                className="goldbtn"
                onClick={() => setAuthOpen(true)}
              >
                Sign in / Create account <span>↗</span>
              </button>
            </div>
          </div>
        ) : !hasAccess ? (
          <div className="panelBox" style={{ marginTop: 28, maxWidth: 620 }}>
            <div className="eyebrow">ACCESS LOCKED • ADMIN APPROVAL REQUIRED</div>
            <h3 style={{ font: "700 24px Manrope, sans-serif", margin: "10px 0" }}>
              Pay After Matches are not yet open for {user.name}
            </h3>
            <p className="muted" style={{ lineHeight: 1.7 }}>
              Your account (<strong>{user.email}</strong>) does not currently have
              Pay After Matches access enabled. Once the admin opens access for your
              account from the Analyst Desk, all provided matches will appear here
              automatically. Need access? Contact admin on Telegram{" "}
              <a
                href="https://t.me/surematches006"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: "var(--gold)", fontWeight: 700 }}
              >
                @surematches006
              </a>{" "}
              or via{" "}
              <Link href="/chat" style={{ color: "var(--gold)", fontWeight: 700 }}>
                Site Chat
              </Link>
              .
            </p>
            <div style={{ display: "flex", gap: 12, marginTop: 18, flexWrap: "wrap" }}>
              <button
                type="button"
                className="goldbtn"
                disabled={refreshing}
                onClick={refreshPayAfterState}
              >
                {refreshing ? "Checking..." : "Refresh Access Status"} <span>↻</span>
              </button>
              <Link href="/member" className="login">
                Back to Member Portal
              </Link>
            </div>
          </div>
        ) : (
          <div style={{ marginTop: 26 }}>
            <div className="kpiRow">
              <div className="kpiBox">
                <div className="kpiLabel">ACCESS STATUS</div>
                <div className="kpiVal" style={{ color: "var(--win)" }}>
                  OPEN
                </div>
              </div>
              <div className="kpiBox">
                <div className="kpiLabel">ACTIVE MATCHES</div>
                <div className="kpiVal">{summary.pendingCount}</div>
              </div>
              <div className="kpiBox">
                <div className="kpiLabel">WON MATCHES</div>
                <div className="kpiVal">{summary.wonCount}</div>
              </div>
              <div className="kpiBox">
                <div className="kpiLabel">PAYMENT DUE</div>
                <div
                  className="kpiVal"
                  style={{
                    color: summary.dueAmount > 0 ? "var(--gold)" : "var(--win)",
                  }}
                >
                  ${summary.dueAmount.toFixed(2)}
                </div>
              </div>
            </div>

            {error && <div className="errorBox" style={{ marginTop: 16 }}>{error}</div>}
            {feedback && (
              <div className="successBox" style={{ marginTop: 16 }}>
                {feedback}
              </div>
            )}

            {matches.length === 0 ? (
              <div className="panelBox" style={{ marginTop: 20 }}>
                <p className="muted">
                  Your Pay After access is open, and no matches have been posted yet.
                  Check back soon for the next admin release.
                </p>
              </div>
            ) : (
              <div className="archiveList" style={{ marginTop: 20 }}>
                {matches.map((m) => {
                  const payment = paidByMatchId.get(m.id);
                  const isWon = m.outcome === "won";
                  const isPaid = Boolean(payment);

                  return (
                    <div key={m.id} className="archiveEditionCard">
                      <div className="archiveEditionHeader">
                        <div>
                          <span className="eyebrow">
                            {m.league} • {m.matchDate} • {m.time}
                          </span>
                          <h3
                            style={{
                              font: "700 20px Manrope, sans-serif",
                              margin: "6px 0 4px",
                            }}
                          >
                            {m.home} vs {m.away}
                          </h3>
                          <div style={{ fontSize: 12, color: "var(--muted)" }}>
                            Selection: <strong style={{ color: "var(--ink)" }}>{m.market}</strong>{" "}
                            @ <strong style={{ color: "var(--gold)" }}>{formatOdds(m.odds, oddsFormat)}</strong>{" "}
                            • Confidence {m.confidence}%
                          </div>
                        </div>

                        <div style={{ textAlign: "right" }}>
                          <span className={`outcomeBadge outcome-${m.outcome}`}>
                            {m.outcome} {m.finalScore ? `(${m.finalScore})` : ""}
                          </span>
                          <div
                            style={{
                              fontSize: 11,
                              color: "var(--muted)",
                              marginTop: 8,
                            }}
                          >
                            Post-Win Fee:{" "}
                            <strong style={{ color: "var(--ink)" }}>
                              ${m.fee.toFixed(2)}
                            </strong>
                          </div>
                        </div>
                      </div>

                      <p
                        className="muted"
                        style={{
                          marginTop: 12,
                          lineHeight: 1.6,
                          fontSize: 12,
                        }}
                      >
                        {m.analystNote}
                      </p>

                      <div
                        style={{
                          marginTop: 14,
                          paddingTop: 12,
                          borderTop: "1px solid #242924",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 12,
                          flexWrap: "wrap",
                        }}
                      >
                        {m.outcome === "pending" && (
                          <span className="status">
                            <i /> NO UPFRONT CHARGE — PAY ${m.fee.toFixed(2)} ONLY IF WON
                          </span>
                        )}

                        {(m.outcome === "lost" || m.outcome === "void") && (
                          <span style={{ fontSize: 11, color: "var(--muted)" }}>
                            Settled as {m.outcome.toUpperCase()} — $0.00 fee owed.
                          </span>
                        )}

                        {isWon && isPaid && payment && (
                          <span style={{ fontSize: 11, color: "var(--win)", fontWeight: 700 }}>
                            ✓ PAID (${payment.amount.toFixed(2)}) on{" "}
                            {new Date(payment.paidAt).toLocaleDateString()}
                          </span>
                        )}

                        {isWon && !isPaid && (
                          <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 10 }}>
                            <div
                              style={{
                                padding: "10px 12px",
                                background: "rgba(214, 173, 97, 0.08)",
                                border: "1px solid rgba(214, 173, 97, 0.45)",
                                fontSize: 11,
                                lineHeight: 1.5,
                              }}
                            >
                              <strong style={{ color: "var(--gold)" }}>
                                ⚠ M-Pesa Safaricom: +254729270116 • Crypto (Binance ID): 94780808
                              </strong>{" "}
                              — Send <strong>${m.fee.toFixed(2)}</strong> via M-Pesa or Binance Transfer
                              and <strong>wait for confirmation after payment</strong>.
                            </div>
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                gap: 12,
                                flexWrap: "wrap",
                              }}
                            >
                              <span
                                style={{
                                  fontSize: 12,
                                  color: "var(--gold)",
                                  fontWeight: 700,
                                }}
                              >
                                Match Won — Fee Due: ${m.fee.toFixed(2)}
                              </span>
                              <button
                                type="button"
                                className="goldbtn"
                                disabled={busyId === m.id}
                                onClick={() => handlePayMatch(m.id)}
                              >
                                {busyId === m.id
                                  ? "Processing..."
                                  : `Confirm M-Pesa Payment ($${m.fee.toFixed(2)})`}{" "}
                                <span>↗</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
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
