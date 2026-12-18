"use client";

import { useState } from "react";
import type { MatchPick, OddsFormat, PublicUser } from "@/lib/types";
import { formatOdds } from "@/lib/utils";

interface AnalysisModalProps {
  pick: MatchPick | null;
  user: PublicUser | null;
  oddsFormat: OddsFormat;
  onClose: () => void;
  onOpenAuth: () => void;
  onOpenCheckout: () => void;
  onUserUpdated: (user: PublicUser) => void;
}

export default function AnalysisModal({
  pick,
  user,
  oddsFormat,
  onClose,
  onOpenAuth,
  onOpenCheckout,
  onUserUpdated,
}: AnalysisModalProps) {
  const [stake, setStake] = useState<string>(String(user?.unitSize ?? 25));
  const [betFeedback, setBetFeedback] = useState("");
  const [betError, setBetError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!pick) return null;

  const hasMemberAccess =
    Boolean(user && (user.tier !== "none" || user.role === "analyst")) ||
    pick.outcome !== "pending";

  const isSaved = Boolean(user?.savedPickIds.includes(pick.id));

  async function handleToggleSave() {
    if (!user || !pick) {
      onOpenAuth();
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toggleSavePickId: pick.id }),
      });
      const data = await res.json();
      if (res.ok && data.user) {
        onUserUpdated(data.user);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleLogBet(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !pick) {
      onOpenAuth();
      return;
    }
    setBetError("");
    setBetFeedback("");
    setBusy(true);
    try {
      const res = await fetch("/api/member/bets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pickId: pick.id, stake: Number(stake) }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBetError(data.error ?? "Unable to log bet.");
        return;
      }
      onUserUpdated(data.user);
      setBetFeedback(
        `Logged $${Number(stake).toFixed(2)} on ${pick.market}. View in Member Portal.`
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modalShade" onClick={onClose}>
      <div className="modal modalWide" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label="Close analysis">
          ×
        </button>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            paddingRight: 28,
            flexWrap: "wrap",
          }}
        >
          <div className="eyebrow">
            0{pick.order} / {pick.league} • {pick.time}
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span className="tag">{pick.tag}</span>
            <span className={`outcomeBadge outcome-${pick.outcome}`}>
              {pick.outcome}
              {pick.finalScore ? ` (${pick.finalScore})` : ""}
            </span>
          </div>
        </div>

        <h2 style={{ marginTop: 14 }}>
          {pick.home} <em>vs</em> {pick.away}
        </h2>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: 12,
            marginTop: 14,
            padding: 16,
            background: "#101411",
            border: "1px solid var(--line)",
          }}
        >
          <div>
            <small style={{ fontSize: 8, letterSpacing: 1.2, color: "var(--muted)" }}>
              SELECTED MARKET
            </small>
            <div style={{ fontWeight: 700, fontSize: 13, marginTop: 4 }}>
              {pick.market}
            </div>
          </div>
          <div>
            <small style={{ fontSize: 8, letterSpacing: 1.2, color: "var(--muted)" }}>
              PRICE ({oddsFormat.toUpperCase()})
            </small>
            <div
              style={{
                font: "700 20px Manrope, sans-serif",
                color: "var(--gold)",
                marginTop: 2,
              }}
            >
              {formatOdds(pick.odds, oddsFormat)}
            </div>
          </div>
          <div>
            <small style={{ fontSize: 8, letterSpacing: 1.2, color: "var(--muted)" }}>
              MODEL CONFIDENCE
            </small>
            <div style={{ font: "700 20px Manrope, sans-serif", marginTop: 2 }}>
              {pick.confidence}%
            </div>
          </div>
        </div>

        <div style={{ marginTop: 18 }}>
          <div className="eyebrow">EXECUTIVE SUMMARY</div>
          <p style={{ color: "#d7dad3", marginTop: 8 }}>{pick.analysis.summary}</p>
        </div>

        {hasMemberAccess ? (
          <>
            <div style={{ marginTop: 18 }}>
              <div className="eyebrow">TACTICAL & FORM BREAKDOWN</div>
              <p style={{ color: "#bfc4bc", marginTop: 8 }}>
                {pick.analysis.tacticalNote}
              </p>

              <div className="formRow" style={{ marginTop: 14 }}>
                <div
                  style={{
                    padding: 12,
                    background: "#111512",
                    border: "1px solid var(--line)",
                  }}
                >
                  <div style={{ fontSize: 10, color: "var(--muted)", marginBottom: 8 }}>
                    {pick.home} — Last 5
                  </div>
                  <div className="formPills">
                    {pick.analysis.homeForm.map((r, idx) => (
                      <span key={idx} className={`formPill ${r}`}>
                        {r}
                      </span>
                    ))}
                  </div>
                </div>
                <div
                  style={{
                    padding: 12,
                    background: "#111512",
                    border: "1px solid var(--line)",
                  }}
                >
                  <div style={{ fontSize: 10, color: "var(--muted)", marginBottom: 8 }}>
                    {pick.away} — Last 5
                  </div>
                  <div className="formPills">
                    {pick.analysis.awayForm.map((r, idx) => (
                      <span key={idx} className={`formPill ${r}`}>
                        {r}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="formRow" style={{ marginTop: 16 }}>
              <div className="panelBox">
                <div className="panelTitle">
                  <span>KEY METRICS</span>
                  <small>
                    {pick.home} / {pick.away}
                  </small>
                </div>
                <div className="breakdownList">
                  {pick.analysis.keyMetrics.map((m) => (
                    <div key={m.label} className="breakdownRow">
                      <span style={{ color: "var(--muted)" }}>{m.label}</span>
                      <strong>{m.home}</strong>
                      <strong>{m.away}</strong>
                    </div>
                  ))}
                </div>
              </div>

              <div className="panelBox">
                <div className="panelTitle">
                  <span>BOOKMAKER VERIFICATION</span>
                  <small>LIVE QUOTES</small>
                </div>
                <div className="breakdownList">
                  {pick.bookmakerOdds.map((q) => (
                    <div key={q.bookie} className="breakdownRow">
                      <span>{q.bookie}</span>
                      <span style={{ color: "var(--muted)", fontSize: 10 }}>Verified</span>
                      <strong style={{ color: "var(--gold)" }}>
                        {formatOdds(q.odds, oddsFormat)}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div
              style={{
                marginTop: 16,
                padding: 14,
                background: "#101411",
                border: "1px solid var(--line)",
                fontSize: 11,
                color: "#b7bcb4",
              }}
            >
              <strong style={{ color: "var(--gold)" }}>Head-to-Head:</strong>{" "}
              {pick.analysis.h2h}
              <br />
              <strong style={{ color: "var(--gold)" }}>Primary Risk Factor:</strong>{" "}
              {pick.analysis.riskFactor}
            </div>

            <div
              style={{
                marginTop: 18,
                paddingTop: 16,
                borderTop: "1px solid var(--line)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <button
                type="button"
                className={`ghostBtn ${isSaved ? "active" : ""}`}
                onClick={handleToggleSave}
                disabled={busy}
              >
                {isSaved ? "★ Saved to shortlist" : "☆ Save pick"}
              </button>

              <form
                onSubmit={handleLogBet}
                style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}
              >
                <label style={{ fontSize: 10, color: "var(--muted)" }}>Stake ($)</label>
                <input
                  className="calcInput"
                  type="number"
                  min={1}
                  step="1"
                  value={stake}
                  onChange={(e) => setStake(e.target.value)}
                />
                <button
                  type="submit"
                  className="goldbtn"
                  style={{ marginTop: 0, padding: "10px 14px", gap: 10 }}
                  disabled={busy}
                >
                  Log to Bet Tracker ↗
                </button>
              </form>
            </div>
            {betError && <div className="errorBox">{betError}</div>}
            {betFeedback && <div className="successBox">{betFeedback}</div>}
          </>
        ) : (
          <div
            style={{
              marginTop: 18,
              padding: 20,
              background: "#101411",
              border: "1px solid #76603a",
            }}
          >
            <div className="eyebrow">MEMBER INTELLIGENCE LOCKED</div>
            <p style={{ marginTop: 8 }}>
              Full tactical match breakdowns, Last-5 form splits, expected goals
              metrics, and live bookmaker verification are reserved for active More
              Wins members.
            </p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 14 }}>
              <button
                type="button"
                className="goldbtn"
                style={{ marginTop: 0 }}
                onClick={() => {
                  onClose();
                  onOpenCheckout();
                }}
              >
                Unlock from $5 / day <span>↗</span>
              </button>
              {!user && (
                <button
                  type="button"
                  className="login"
                  onClick={() => {
                    onClose();
                    onOpenAuth();
                  }}
                >
                  Already a member? Sign in ↗
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
