"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import AuthModal from "./AuthModal";
import CheckoutModal, { type PaidTier } from "./CheckoutModal";
import SiteFooter from "./SiteFooter";
import SiteHeader from "./SiteHeader";
import type { DailyEdition, MatchPick, OddsFormat, PublicUser } from "@/lib/types";
import { formatOdds } from "@/lib/utils";

interface MemberPortalClientProps {
  initialUser: PublicUser | null;
  editions: DailyEdition[];
}

export default function MemberPortalClient({
  initialUser,
  editions,
}: MemberPortalClientProps) {
  const [user, setUser] = useState<PublicUser | null>(initialUser);
  const [authOpen, setAuthOpen] = useState(false);
  const [checkoutPlan, setCheckoutPlan] = useState<PaidTier | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [oddsFormat, setOddsFormat] = useState<OddsFormat>(
    initialUser?.oddsFormat ?? "decimal"
  );
  const [unitSize, setUnitSize] = useState<number>(initialUser?.unitSize ?? 25);
  const [dailyStakeLimit, setDailyStakeLimit] = useState<number>(
    initialUser?.dailyStakeLimit ?? 150
  );
  const [dailyAlertEnabled, setDailyAlertEnabled] = useState<boolean>(
    initialUser?.dailyAlertEnabled ?? true
  );

  const allPicksMap = useMemo(() => {
    const map = new Map<string, MatchPick>();
    editions.forEach((ed) => ed.picks.forEach((p) => map.set(p.id, p)));
    return map;
  }, [editions]);

  const savedPicks = useMemo(() => {
    if (!user) return [];
    return user.savedPickIds
      .map((id) => allPicksMap.get(id))
      .filter((p): p is MatchPick => Boolean(p));
  }, [allPicksMap, user]);

  const betStats = useMemo(() => {
    if (!user) return { totalStaked: 0, netProfit: 0, settledCount: 0, wins: 0 };
    let totalStaked = 0;
    let netProfit = 0;
    let settledCount = 0;
    let wins = 0;

    for (const bet of user.trackedBets) {
      totalStaked += bet.stake;
      if (bet.outcome === "won") {
        netProfit += bet.stake * (bet.odds - 1);
        settledCount += 1;
        wins += 1;
      } else if (bet.outcome === "lost") {
        netProfit -= bet.stake;
        settledCount += 1;
      } else if (bet.outcome === "void") {
        settledCount += 1;
      }
    }

    return {
      totalStaked,
      netProfit,
      settledCount,
      wins,
    };
  }, [user]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
  }

  async function handleSavePreferences(e: React.FormEvent) {
    e.preventDefault();
    setSavingPrefs(true);
    setStatusMessage("");
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          oddsFormat,
          unitSize,
          dailyStakeLimit,
          dailyAlertEnabled,
        }),
      });
      const data = await res.json();
      if (res.ok && data.user) {
        setUser(data.user);
        setStatusMessage("Preferences and responsible stake limits saved.");
      }
    } finally {
      setSavingPrefs(false);
    }
  }

  async function handleDeleteBet(betId: string) {
    const res = await fetch(`/api/member/bets?betId=${encodeURIComponent(betId)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (res.ok && data.user) {
      setUser(data.user);
    }
  }

  async function handleCancelMembership() {
    const res = await fetch("/api/billing/checkout", { method: "DELETE" });
    const data = await res.json();
    if (res.ok && data.user) {
      setUser(data.user);
      setStatusMessage("Membership downgraded to Free Tier.");
    }
  }

  function handleUserSignedIn(nextUser: PublicUser) {
    setUser(nextUser);
    setOddsFormat(nextUser.oddsFormat);
    setUnitSize(nextUser.unitSize);
    setDailyStakeLimit(nextUser.dailyStakeLimit);
    setDailyAlertEnabled(nextUser.dailyAlertEnabled);
  }

  return (
    <main>
      <SiteHeader user={user} onOpenAuth={() => setAuthOpen(true)} />

      <section className="wrap subpageWrap">
        <div className="sectionHead">
          <div>
            <div className="eyebrow">MEMBER PORTAL</div>
            <h2>
              Account &amp; <em>Bet Tracker.</em>
            </h2>
            <p className="muted">
              Manage your subscription, personal tracked bets, saved shortlist, and
              responsible staking guardrails.
            </p>
          </div>
          {user && (
            <div style={{ display: "flex", gap: 10 }}>
              {user.role === "analyst" && (
                <Link href="/admin" className="login">
                  Open Analyst Desk ↗
                </Link>
              )}
              <button type="button" className="ghostBtn" onClick={handleLogout}>
                Sign out
              </button>
            </div>
          )}
        </div>

        {!user ? (
          <div className="panelBox" style={{ marginTop: 28, maxWidth: 560 }}>
            <div className="eyebrow">SIGN IN REQUIRED</div>
            <h3 style={{ font: "700 24px Manrope, sans-serif", margin: "10px 0" }}>
              Access your More Wins Member Portal
            </h3>
            <p className="muted" style={{ lineHeight: 1.7 }}>
              Sign in with your member credentials or use one-click demo access to
              inspect personal bet tracking, billing invoices, and saved picks.
            </p>
            <div style={{ display: "flex", gap: 12, marginTop: 18, flexWrap: "wrap" }}>
              <button
                type="button"
                className="goldbtn"
                onClick={() => setAuthOpen(true)}
              >
                Member login / Demo access <span>↗</span>
              </button>
              <Link href="/#picks" className="login">
                Back to Daily Three
              </Link>
            </div>
          </div>
        ) : (
          <div className="subpageGrid">
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div className="panelBox">
                <div className="panelTitle">
                  <span>PAY AFTER MATCHES</span>
                  <small>
                    {user.payAfterAccess || user.role === "analyst"
                      ? "ACCESS OPEN"
                      : "ADMIN APPROVAL REQUIRED"}
                  </small>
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
                  <p className="muted" style={{ fontSize: 12, margin: 0 }}>
                    {user.payAfterAccess || user.role === "analyst"
                      ? "Your account has Pay After Matches access enabled. View provided matches and settle fees only after wins."
                      : "Pay After Matches are opened per member by the admin. Once opened, you can view matches and pay only after a win."}
                  </p>
                  <Link href="/pay-after" className="goldbtn">
                    {user.payAfterAccess || user.role === "analyst"
                      ? "Open Pay After Desk"
                      : "Check Access Status"}{" "}
                    <span>↗</span>
                  </Link>
                </div>
              </div>

              <div className="panelBox">
                <div className="panelTitle">
                  <span>PERSONAL BET TRACKER</span>
                  <small>{user.trackedBets.length} LOGGED</small>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, 1fr)",
                    gap: 10,
                    marginBottom: 16,
                  }}
                >
                  <div style={{ padding: 12, background: "#0e110f", border: "1px solid var(--line)" }}>
                    <small style={{ fontSize: 8, color: "var(--muted)" }}>TOTAL STAKED</small>
                    <div style={{ font: "700 18px Manrope, sans-serif", marginTop: 4 }}>
                      ${betStats.totalStaked.toFixed(2)}
                    </div>
                  </div>
                  <div style={{ padding: 12, background: "#0e110f", border: "1px solid var(--line)" }}>
                    <small style={{ fontSize: 8, color: "var(--muted)" }}>NET PROFIT</small>
                    <div
                      style={{
                        font: "700 18px Manrope, sans-serif",
                        marginTop: 4,
                        color: betStats.netProfit >= 0 ? "var(--win)" : "var(--loss)",
                      }}
                    >
                      {betStats.netProfit >= 0 ? "+" : ""}${betStats.netProfit.toFixed(2)}
                    </div>
                  </div>
                  <div style={{ padding: 12, background: "#0e110f", border: "1px solid var(--line)" }}>
                    <small style={{ fontSize: 8, color: "var(--muted)" }}>SETTLED WINS</small>
                    <div style={{ font: "700 18px Manrope, sans-serif", marginTop: 4, color: "var(--gold)" }}>
                      {betStats.wins} / {betStats.settledCount}
                    </div>
                  </div>
                </div>

                {user.trackedBets.length === 0 ? (
                  <p className="muted">
                    No personal bets logged yet. Open any pick&apos;s analysis modal
                    on the home page to log a stake.
                  </p>
                ) : (
                  <div style={{ overflowX: "auto" }}>
                    <table className="ledgerTable">
                      <thead>
                        <tr>
                          <th>Fixture</th>
                          <th>Market</th>
                          <th>Odds</th>
                          <th>Stake</th>
                          <th>Status</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {user.trackedBets.map((b) => (
                          <tr key={b.id}>
                            <td>{b.matchLabel}</td>
                            <td>{b.market}</td>
                            <td>{formatOdds(b.odds, user.oddsFormat)}</td>
                            <td>${b.stake.toFixed(2)}</td>
                            <td>
                              <span className={`outcomeBadge outcome-${b.outcome}`}>
                                {b.outcome}
                              </span>
                            </td>
                            <td>
                              <button
                                type="button"
                                className="ghostBtn"
                                onClick={() => handleDeleteBet(b.id)}
                              >
                                Remove
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="panelBox">
                <div className="panelTitle">
                  <span>SAVED SHORTLIST PICKS</span>
                  <small>{savedPicks.length} BOOKMARKED</small>
                </div>
                {savedPicks.length === 0 ? (
                  <p className="muted">
                    No saved selections yet. Click &quot;☆ Save&quot; on any Daily
                    Three card.
                  </p>
                ) : (
                  <div className="breakdownList">
                    {savedPicks.map((p) => (
                      <div key={p.id} className="breakdownRow">
                        <div>
                          <div style={{ fontWeight: 700 }}>
                            {p.home} vs {p.away}
                          </div>
                          <small style={{ color: "var(--muted)" }}>
                            {p.league} • {p.market}
                          </small>
                        </div>
                        <strong style={{ color: "var(--gold)" }}>
                          {formatOdds(p.odds, user.oddsFormat)}
                        </strong>
                        <span className={`outcomeBadge outcome-${p.outcome}`}>
                          {p.outcome}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div className="panelBox">
                <div className="panelTitle">
                  <span>MEMBERSHIP STATUS</span>
                  <small>{user.role.toUpperCase()}</small>
                </div>
                <div
                  style={{
                    padding: 16,
                    background: "#0e110f",
                    border: "1px solid #76603a",
                  }}
                >
                  <div style={{ fontSize: 9, letterSpacing: 1.4, color: "var(--gold)" }}>
                    CURRENT PLAN
                  </div>
                  <div style={{ font: "700 26px Manrope, sans-serif", marginTop: 4 }}>
                    {user.tier === "none"
                      ? "Free Preview"
                      : `${user.tier.charAt(0).toUpperCase() + user.tier.slice(1)} Access`}
                  </div>
                  {user.tierExpiresAt && user.tier !== "none" && (
                    <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>
                      Active through {user.tierExpiresAt.slice(0, 10)}
                    </div>
                  )}
                </div>

                <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="goldbtn"
                    style={{ padding: "11px 15px", gap: 12 }}
                    onClick={() => setCheckoutPlan("weekly")}
                  >
                    {user.tier === "none" ? "Upgrade access" : "Change / Extend plan"}{" "}
                    <span>↗</span>
                  </button>
                  {user.tier !== "none" && (
                    <button
                      type="button"
                      className="ghostBtn"
                      onClick={handleCancelMembership}
                    >
                      Cancel plan
                    </button>
                  )}
                </div>

                {user.invoices.length > 0 && (
                  <div style={{ marginTop: 18 }}>
                    <div className="eyebrow" style={{ marginBottom: 8 }}>
                      BILLING HISTORY
                    </div>
                    <div className="breakdownList">
                      {user.invoices.map((inv) => (
                        <div key={inv.id} className="breakdownRow">
                          <div>
                            <div style={{ fontWeight: 600 }}>{inv.planName}</div>
                            <small style={{ color: "var(--muted)", fontSize: 10 }}>
                              {inv.id} • {inv.date.slice(0, 10)}
                            </small>
                          </div>
                          <span style={{ color: "var(--muted)", fontSize: 10 }}>
                            {inv.paymentMethod}
                          </span>
                          <strong style={{ color: "var(--gold)" }}>
                            ${inv.amount.toFixed(2)}
                          </strong>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="panelBox">
                <div className="panelTitle">
                  <span>PREFERENCES &amp; GUARDRAILS</span>
                  <small>RESPONSIBLE PLAY</small>
                </div>
                <form onSubmit={handleSavePreferences}>
                  <div className="field" style={{ marginTop: 0 }}>
                    <label>Preferred Odds Format</label>
                    <select
                      className="select"
                      value={oddsFormat}
                      onChange={(e) => setOddsFormat(e.target.value as OddsFormat)}
                    >
                      <option value="decimal">Decimal (1.42)</option>
                      <option value="fractional">Fractional (21/50)</option>
                      <option value="american">American (-238)</option>
                    </select>
                  </div>

                  <div className="formRow">
                    <div className="field">
                      <label>Default Unit ($)</label>
                      <input
                        className="input"
                        type="number"
                        min={1}
                        value={unitSize}
                        onChange={(e) => setUnitSize(Number(e.target.value) || 1)}
                      />
                    </div>
                    <div className="field">
                      <label>Daily Stake Limit ($)</label>
                      <input
                        className="input"
                        type="number"
                        min={5}
                        value={dailyStakeLimit}
                        onChange={(e) => setDailyStakeLimit(Number(e.target.value) || 5)}
                      />
                    </div>
                  </div>

                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      marginTop: 14,
                      fontSize: 12,
                      color: "#c9cdc5",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={dailyAlertEnabled}
                      onChange={(e) => setDailyAlertEnabled(e.target.checked)}
                    />
                    Notify me when The Daily Three drops (08:00 UTC)
                  </label>

                  {statusMessage && <div className="successBox">{statusMessage}</div>}

                  <button
                    type="submit"
                    className="login"
                    style={{ width: "100%", marginTop: 16 }}
                    disabled={savingPrefs}
                  >
                    {savingPrefs ? "Saving..." : "Save preferences"}
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}
      </section>

      <SiteFooter />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={handleUserSignedIn}
      />

      <CheckoutModal
        planId={checkoutPlan}
        user={user}
        onClose={() => setCheckoutPlan(null)}
        onActivated={(updated) => setUser(updated)}
      />
    </main>
  );
}
