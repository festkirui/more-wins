"use client";

import Link from "next/link";
import { useState } from "react";
import AuthModal from "./AuthModal";
import SiteFooter from "./SiteFooter";
import SiteHeader from "./SiteHeader";
import type {
  AdminChatMessage,
  AdminUserDetail,
  DailyEdition,
  MembershipTier,
  PayAfterMatch,
  PayAfterPayment,
  PayAfterUserSummary,
  PickOutcome,
  PublicUser,
  SiteSettings,
} from "@/lib/types";

interface AdminDeskClientProps {
  initialUser: PublicUser | null;
  initialTodayDate: string;
  initialEditions: DailyEdition[];
  initialPayAfterMatches: PayAfterMatch[];
  initialPayAfterPayments: PayAfterPayment[];
  initialPayAfterUsers: PayAfterUserSummary[];
  initialAdminMessages: AdminChatMessage[];
  initialAdminUsers: AdminUserDetail[];
  initialSiteSettings: SiteSettings;
}

interface DraftPick {
  league: string;
  time: string;
  home: string;
  away: string;
  market: string;
  odds: string;
  tag: string;
  confidence: string;
  summary: string;
  tacticalNote: string;
}

const EMPTY_PICKS: [DraftPick, DraftPick, DraftPick] = [
  {
    league: "PREMIER LEAGUE",
    time: "15:00",
    home: "Chelsea",
    away: "Brentford",
    market: "Chelsea — Draw No Bet",
    odds: "1.44",
    tag: "LOWER RISK",
    confidence: "82",
    summary: "Home territorial dominance paired with DNB downside protection.",
    tacticalNote: "High-volume wing progression against Brentford's away block.",
  },
  {
    league: "BUNDESLIGA",
    time: "17:30",
    home: "Bayern Munich",
    away: "Wolfsburg",
    market: "Over 2.5 Goals",
    odds: "1.48",
    tag: "GOALS",
    confidence: "80",
    summary: "Consistent shot volume at the Allianz Arena clears the 2.5 threshold.",
    tacticalNote: "Both sides average over 3.1 combined xG across recent home/away splits.",
  },
  {
    league: "LA LIGA",
    time: "20:00",
    home: "Real Betis",
    away: "Girona",
    market: "Both Teams to Score",
    odds: "1.65",
    tag: "BOTH TEAMS",
    confidence: "77",
    summary: "Open midfield structure creates high-quality transition windows.",
    tacticalNote: "BTTS landed in 4 of the last 5 league meetings.",
  },
];

export default function AdminDeskClient({
  initialUser,
  initialTodayDate,
  initialEditions,
  initialPayAfterMatches,
  initialPayAfterPayments,
  initialPayAfterUsers,
  initialAdminMessages,
  initialAdminUsers,
  initialSiteSettings,
}: AdminDeskClientProps) {
  const [user, setUser] = useState<PublicUser | null>(initialUser);
  const [editions, setEditions] = useState<DailyEdition[]>(initialEditions);
  const [todayDate, setTodayDate] = useState(initialTodayDate);
  const [activeTab, setActiveTab] = useState<
    "overview" | "settle" | "publish" | "pay-after" | "users" | "messages" | "settings"
  >("overview");
  const [authOpen, setAuthOpen] = useState(false);

  const [scoreInputs, setScoreInputs] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Pay After Matches state
  const [payAfterMatches, setPayAfterMatches] =
    useState<PayAfterMatch[]>(initialPayAfterMatches);
  const [payAfterPayments, setPayAfterPayments] =
    useState<PayAfterPayment[]>(initialPayAfterPayments);
  const [payAfterUsers, setPayAfterUsers] =
    useState<PayAfterUserSummary[]>(initialPayAfterUsers);
  const [userSearch, setUserSearch] = useState("");
  const [paScoreInputs, setPaScoreInputs] = useState<Record<string, string>>({});

  const [paDate, setPaDate] = useState("2026-12-18");
  const [paLeague, setPaLeague] = useState("PREMIER LEAGUE");
  const [paTime, setPaTime] = useState("20:00");
  const [paHome, setPaHome] = useState("");
  const [paAway, setPaAway] = useState("");
  const [paMarket, setPaMarket] = useState("");
  const [paOdds, setPaOdds] = useState("1.85");
  const [paFee, setPaFee] = useState("25");
  const [paConfidence, setPaConfidence] = useState("85");
  const [paNote, setPaNote] = useState("");

  // Admin Messages state
  const [adminMessages, setAdminMessages] =
    useState<AdminChatMessage[]>(initialAdminMessages);
  const [replyInputs, setReplyInputs] = useState<Record<string, string>>({});

  // Admin Users & Site Settings state
  const [adminUsers, setAdminUsers] = useState<AdminUserDetail[]>(initialAdminUsers);
  const [memberSearch, setMemberSearch] = useState("");
  const [settingsForm, setSettingsForm] =
    useState<SiteSettings>(initialSiteSettings);
  const [settingsTodayDate, setSettingsTodayDate] = useState(initialTodayDate);

  // Publish form state
  const [pubDate, setPubDate] = useState("2026-12-18");
  const [pubDayLabel, setPubDayLabel] = useState("FRIDAY");
  const [pubDateShort, setPubDateShort] = useState("18 DEC");
  const [pubNote, setPubNote] = useState(
    "Disciplined Friday slate anchored around expected-goals superiority."
  );
  const [setAsToday, setSetAsToday] = useState(true);
  const [draftPicks, setDraftPicks] =
    useState<[DraftPick, DraftPick, DraftPick]>(EMPTY_PICKS);

  async function loadPayAfterAdminData() {
    const [paRes, chatRes, usersRes, settingsRes] = await Promise.all([
      fetch("/api/pay-after"),
      fetch("/api/chat"),
      fetch("/api/admin/users"),
      fetch("/api/admin/settings"),
    ]);
    if (paRes.ok) {
      const data = await paRes.json();
      setPayAfterMatches(data.matches ?? []);
      setPayAfterPayments(data.payments ?? []);
      setPayAfterUsers(data.users ?? []);
    }
    if (chatRes.ok) {
      const chatData = await chatRes.json();
      setAdminMessages(chatData.messages ?? []);
    }
    if (usersRes.ok) {
      const uData = await usersRes.json();
      setAdminUsers(uData.users ?? []);
    }
    if (settingsRes.ok) {
      const sData = await settingsRes.json();
      if (sData.siteSettings) setSettingsForm(sData.siteSettings);
      if (sData.todayDate) {
        setTodayDate(sData.todayDate);
        setSettingsTodayDate(sData.todayDate);
      }
    }
  }

  async function handleAdminLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
  }

  async function handleUpdateUserMembership(
    targetUserId: string,
    updates: {
      tier?: MembershipTier;
      payAfterAccess?: boolean;
      role?: "member" | "analyst";
    }
  ) {
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: targetUserId, ...updates }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to update user.");
        return;
      }
      setAdminUsers(data.users ?? []);
      if (typeof updates.payAfterAccess === "boolean") {
        setPayAfterUsers((prev) =>
          prev.map((u) =>
            u.id === targetUserId
              ? { ...u, payAfterAccess: updates.payAfterAccess! }
              : u
          )
        );
      }
      setFeedback(
        `Updated user ${data.updatedUser?.email ?? targetUserId} successfully.`
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveSiteSettings(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteSettings: settingsForm,
          todayDate: settingsTodayDate,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to save site settings.");
        return;
      }
      setSettingsForm(data.siteSettings);
      setTodayDate(data.todayDate);
      setFeedback("Site-wide pricing, payment details, and active edition saved.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReplyMessage(messageId: string) {
    const replyText = (replyInputs[messageId] ?? "").trim();
    if (!replyText) return;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`/api/chat/${encodeURIComponent(messageId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminReply: replyText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to send reply.");
        return;
      }
      setAdminMessages(data.messages ?? []);
      setReplyInputs((prev) => ({ ...prev, [messageId]: "" }));
      setFeedback("Reply sent to user.");
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkMessageRead(messageId: string) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/chat/${encodeURIComponent(messageId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markRead: true }),
      });
      const data = await res.json();
      if (res.ok) {
        setAdminMessages(data.messages ?? []);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDemoAnalystSignIn() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoRole: "analyst" }),
      });
      const data = await res.json();
      if (res.ok && data.user) {
        setUser(data.user);
        await loadPayAfterAdminData();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleUserPayAfter(targetUserId: string, nextAccess: boolean) {
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/pay-after/access", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: targetUserId, payAfterAccess: nextAccess }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to update user access.");
        return;
      }
      setPayAfterUsers(data.users ?? []);
      setFeedback(
        `${nextAccess ? "Opened" : "Revoked"} Pay After Matches access for ${data.updatedUser?.email ?? targetUserId}.`
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleCreatePayAfterMatch(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/pay-after", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matchDate: paDate,
          league: paLeague,
          time: paTime,
          home: paHome,
          away: paAway,
          market: paMarket,
          odds: Number(paOdds),
          fee: Number(paFee),
          confidence: Number(paConfidence),
          analystNote: paNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to create pay-after match.");
        return;
      }
      setPayAfterMatches(data.matches ?? []);
      setPaHome("");
      setPaAway("");
      setPaMarket("");
      setPaNote("");
      setFeedback(`Added Pay After match: ${data.match.home} vs ${data.match.away}.`);
    } finally {
      setBusy(false);
    }
  }

  async function handleSettlePayAfterMatch(matchId: string, outcome: PickOutcome) {
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`/api/pay-after/${encodeURIComponent(matchId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          outcome,
          finalScore: paScoreInputs[matchId] ?? "",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to settle pay-after match.");
        return;
      }
      setPayAfterMatches(data.matches ?? []);
      setFeedback(`Settled Pay After match ${matchId} as ${outcome.toUpperCase()}.`);
    } finally {
      setBusy(false);
    }
  }

  async function handleDeletePayAfterMatch(matchId: string) {
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`/api/pay-after/${encodeURIComponent(matchId)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to delete pay-after match.");
        return;
      }
      setPayAfterMatches(data.matches ?? []);
      setFeedback("Removed Pay After match.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAdminMarkPaid(matchId: string, userId: string) {
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/pay-after/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matchId, userId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to mark payment.");
        return;
      }
      setPayAfterPayments(data.payments ?? []);
      setFeedback("Marked Pay After fee as paid.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSettle(pickId: string, outcome: PickOutcome) {
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`/api/picks/${encodeURIComponent(pickId)}/settle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          outcome,
          finalScore: scoreInputs[pickId] ?? "",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to settle selection.");
        return;
      }
      setEditions(data.editions);
      setFeedback(
        `Settled selection ${pickId} as ${outcome.toUpperCase()}. Live win rate updated to ${data.performance.winRate}%.`
      );
    } finally {
      setBusy(false);
    }
  }

  function updateDraftPick(idx: 0 | 1 | 2, key: keyof DraftPick, val: string) {
    setDraftPicks((prev) => {
      const copy = [...prev] as [DraftPick, DraftPick, DraftPick];
      copy[idx] = { ...copy[idx], [key]: val };
      return copy;
    });
  }

  async function handlePublishEdition(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/picks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: pubDate,
          dayLabel: pubDayLabel,
          dateShort: pubDateShort,
          analystNote: pubNote,
          setAsToday,
          picks: draftPicks.map((p) => ({
            ...p,
            odds: Number(p.odds),
            confidence: Number(p.confidence),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to publish edition.");
        return;
      }
      setEditions(data.editions);
      setTodayDate(data.todayDate);
      setFeedback(
        `Published Daily Three edition for ${pubDateShort} (${pubDate}).`
      );
      setActiveTab("settle");
    } finally {
      setBusy(false);
    }
  }

  const isAnalyst = user?.role === "analyst";

  return (
    <main>
      {isAnalyst ? (
        <>
          <div className="topline">
            <span>
              <i className="pulse" /> INDEPENDENT ADMIN CONTROL CENTER
            </span>
            <span className="topright">
              SIGNED IN AS {user?.email.toUpperCase()} <b>✦</b>
            </span>
          </div>
          <nav className="nav wrap">
            <Link className="brand" href="/admin">
              <span className="brandmark">MW</span>
              <span>
                MORE WINS ADMIN
                <small>FULL SITE MANAGEMENT</small>
              </span>
            </Link>
            <div className="links show" style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <Link href="/" target="_blank">
                Open Public Site ↗
              </Link>
              <Link href="/pay-after" target="_blank">
                Pay After Page ↗
              </Link>
              <Link href="/chat" target="_blank">
                Chat Page ↗
              </Link>
              <button
                type="button"
                className="ghostBtn"
                onClick={handleAdminLogout}
              >
                Sign Out
              </button>
            </div>
          </nav>
        </>
      ) : (
        <SiteHeader user={user} onOpenAuth={() => setAuthOpen(true)} />
      )}

      <section className="wrap subpageWrap">
        <div className="sectionHead">
          <div>
            <div className="eyebrow">INDEPENDENT ADMIN PANEL</div>
            <h2>
              Site <em>Command Center.</em>
            </h2>
            <p className="muted">
              Manage Daily Three editions, Pay After Matches, user memberships &amp;
              confirmations, support messages, and site-wide pricing &amp; payment
              settings from one page.
            </p>
          </div>
          <Link href="/#picks" className="login">
            View live site ↗
          </Link>
        </div>

        {!isAnalyst ? (
          <div className="panelBox" style={{ marginTop: 28, maxWidth: 580 }}>
            <div className="eyebrow">ANALYST AUTHORIZATION</div>
            <h3 style={{ font: "700 24px Manrope, sans-serif", margin: "10px 0" }}>
              Sign in as Lead Analyst
            </h3>
            <p className="muted" style={{ lineHeight: 1.7 }}>
              Publishing and result settlement require analyst credentials. Use the
              one-click demo analyst sign-in below to test publishing and live
              settlement.
            </p>
            <div style={{ display: "flex", gap: 12, marginTop: 18, flexWrap: "wrap" }}>
              <button
                type="button"
                className="goldbtn"
                onClick={handleDemoAnalystSignIn}
                disabled={busy}
              >
                {busy ? "Signing in..." : "Sign in as Lead Analyst (Demo)"} <span>↗</span>
              </button>
              <button
                type="button"
                className="login"
                onClick={() => setAuthOpen(true)}
              >
                Manual login
              </button>
            </div>
          </div>
        ) : (
          <div style={{ marginTop: 28 }}>
            <div className="pickToolbar" style={{ marginTop: 0 }}>
              <div className="tabs" style={{ flexWrap: "wrap" }}>
                <button
                  type="button"
                  className={activeTab === "overview" ? "active" : ""}
                  onClick={() => {
                    setActiveTab("overview");
                    void loadPayAfterAdminData();
                  }}
                >
                  Overview
                </button>
                <button
                  type="button"
                  className={activeTab === "settle" ? "active" : ""}
                  onClick={() => setActiveTab("settle")}
                >
                  Settle Editions
                </button>
                <button
                  type="button"
                  className={activeTab === "publish" ? "active" : ""}
                  onClick={() => setActiveTab("publish")}
                >
                  Publish Daily Three
                </button>
                <button
                  type="button"
                  className={activeTab === "pay-after" ? "active" : ""}
                  onClick={() => {
                    setActiveTab("pay-after");
                    void loadPayAfterAdminData();
                  }}
                >
                  Pay After Matches
                </button>
                <button
                  type="button"
                  className={activeTab === "users" ? "active" : ""}
                  onClick={() => {
                    setActiveTab("users");
                    void loadPayAfterAdminData();
                  }}
                >
                  Users &amp; Plans ({adminUsers.length})
                </button>
                <button
                  type="button"
                  className={activeTab === "messages" ? "active" : ""}
                  onClick={() => {
                    setActiveTab("messages");
                    void loadPayAfterAdminData();
                  }}
                >
                  Messages ({adminMessages.filter((m) => m.status === "unread").length})
                </button>
                <button
                  type="button"
                  className={activeTab === "settings" ? "active" : ""}
                  onClick={() => {
                    setActiveTab("settings");
                    void loadPayAfterAdminData();
                  }}
                >
                  Site Settings
                </button>
              </div>
              <span className="status">
                <i /> ACTIVE TODAY EDITION: {todayDate}
              </span>
            </div>

            {error && <div className="errorBox">{error}</div>}
            {feedback && <div className="successBox">{feedback}</div>}

            {activeTab === "overview" && (
              <div style={{ marginTop: 18, display: "flex", flexDirection: "column", gap: 18 }}>
                <div className="kpiRow">
                  <div className="kpiBox">
                    <div className="kpiLabel">REGISTERED USERS</div>
                    <div className="kpiVal">{adminUsers.length}</div>
                  </div>
                  <div className="kpiBox">
                    <div className="kpiLabel">PAID MEMBERSHIPS</div>
                    <div className="kpiVal" style={{ color: "var(--win)" }}>
                      {adminUsers.filter((u) => u.tier !== "none").length}
                    </div>
                  </div>
                  <div className="kpiBox">
                    <div className="kpiLabel">PAY-AFTER OPEN</div>
                    <div className="kpiVal" style={{ color: "var(--gold)" }}>
                      {adminUsers.filter((u) => u.payAfterAccess).length}
                    </div>
                  </div>
                  <div className="kpiBox">
                    <div className="kpiLabel">UNREAD MESSAGES</div>
                    <div className="kpiVal" style={{ color: "var(--gold)" }}>
                      {adminMessages.filter((m) => m.status === "unread").length}
                    </div>
                  </div>
                </div>

                <div className="panelBox">
                  <div className="panelTitle">
                    <span>QUICK SITE CONTROLS</span>
                    <small>MANAGE EVERYTHING FROM ONE PLACE</small>
                  </div>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="goldbtn"
                      onClick={() => setActiveTab("users")}
                    >
                      Confirm Payments &amp; Activate Users <span>↗</span>
                    </button>
                    <button
                      type="button"
                      className="login"
                      onClick={() => setActiveTab("pay-after")}
                    >
                      Manage Pay After Matches ↗
                    </button>
                    <button
                      type="button"
                      className="login"
                      onClick={() => setActiveTab("messages")}
                    >
                      View User Messages ↗
                    </button>
                    <button
                      type="button"
                      className="login"
                      onClick={() => setActiveTab("publish")}
                    >
                      Publish Daily Three ↗
                    </button>
                    <button
                      type="button"
                      className="login"
                      onClick={() => setActiveTab("settings")}
                    >
                      Edit Prices &amp; Payment Info ↗
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "settle" && (
              <div className="archiveList">
                {editions.map((ed) => (
                  <div key={ed.date} className="archiveEditionCard">
                    <div className="archiveEditionHeader">
                      <div>
                        <span className="eyebrow">
                          {ed.dayLabel} • {ed.dateShort} ({ed.date})
                          {ed.date === todayDate ? " — FEATURED TODAY" : ""}
                        </span>
                        <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>
                          {ed.analystNote}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 14 }}>
                      {ed.picks.map((p) => (
                        <div
                          key={p.id}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 12,
                            flexWrap: "wrap",
                            padding: 12,
                            background: "#0e110f",
                            border: "1px solid #242924",
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13 }}>
                              {p.home} vs {p.away}{" "}
                              <span className={`outcomeBadge outcome-${p.outcome}`} style={{ marginLeft: 8 }}>
                                {p.outcome} {p.finalScore ? `(${p.finalScore})` : ""}
                              </span>
                            </div>
                            <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>
                              {p.league} • {p.market} @ {p.odds.toFixed(2)}
                            </div>
                          </div>

                          <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                            <input
                              className="calcInput"
                              placeholder={p.finalScore ?? "Score 2 - 1"}
                              value={scoreInputs[p.id] ?? p.finalScore ?? ""}
                              onChange={(e) =>
                                setScoreInputs((prev) => ({
                                  ...prev,
                                  [p.id]: e.target.value,
                                }))
                              }
                            />
                            {(["won", "lost", "void", "pending"] as PickOutcome[]).map(
                              (out) => (
                                <button
                                  key={out}
                                  type="button"
                                  className={`ghostBtn ${p.outcome === out ? "active" : ""}`}
                                  disabled={busy}
                                  onClick={() => handleSettle(p.id, out)}
                                >
                                  {out.toUpperCase()}
                                </button>
                              )
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === "publish" && (
              <form onSubmit={handlePublishEdition} className="panelBox" style={{ marginTop: 18 }}>
                <div className="panelTitle">
                  <span>COMPOSE DAILY THREE EDITION</span>
                  <small>EXACTLY 3 SELECTIONS</small>
                </div>

                <div className="formRow">
                  <div className="field">
                    <label>Edition Date (YYYY-MM-DD)</label>
                    <input
                      className="input"
                      type="text"
                      value={pubDate}
                      onChange={(e) => setPubDate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="formRow">
                    <div className="field">
                      <label>Day Label</label>
                      <input
                        className="input"
                        type="text"
                        value={pubDayLabel}
                        onChange={(e) => setPubDayLabel(e.target.value)}
                        required
                      />
                    </div>
                    <div className="field">
                      <label>Date Short</label>
                      <input
                        className="input"
                        type="text"
                        value={pubDateShort}
                        onChange={(e) => setPubDateShort(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="field">
                  <label>Analyst Edition Summary</label>
                  <input
                    className="input"
                    type="text"
                    value={pubNote}
                    onChange={(e) => setPubNote(e.target.value)}
                    required
                  />
                </div>

                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    marginTop: 12,
                    fontSize: 12,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={setAsToday}
                    onChange={(e) => setSetAsToday(e.target.checked)}
                  />
                  Set as active &quot;Today&quot; edition on homepage
                </label>

                <div className="pickGrid" style={{ marginTop: 18 }}>
                  {([0, 1, 2] as const).map((idx) => {
                    const dp = draftPicks[idx];
                    return (
                      <div
                        key={idx}
                        style={{
                          padding: 16,
                          background: "#0e110f",
                          border: "1px solid var(--line)",
                        }}
                      >
                        <div className="eyebrow">SELECTION 0{idx + 1}</div>
                        <div className="field">
                          <label>League</label>
                          <input
                            className="input"
                            value={dp.league}
                            onChange={(e) => updateDraftPick(idx, "league", e.target.value)}
                            required
                          />
                        </div>
                        <div className="formRow">
                          <div className="field">
                            <label>Home Team</label>
                            <input
                              className="input"
                              value={dp.home}
                              onChange={(e) => updateDraftPick(idx, "home", e.target.value)}
                              required
                            />
                          </div>
                          <div className="field">
                            <label>Away Team</label>
                            <input
                              className="input"
                              value={dp.away}
                              onChange={(e) => updateDraftPick(idx, "away", e.target.value)}
                              required
                            />
                          </div>
                        </div>
                        <div className="field">
                          <label>Selected Market</label>
                          <input
                            className="input"
                            value={dp.market}
                            onChange={(e) => updateDraftPick(idx, "market", e.target.value)}
                            required
                          />
                        </div>
                        <div className="formRow">
                          <div className="field">
                            <label>Decimal Odds</label>
                            <input
                              className="input"
                              type="number"
                              step="0.01"
                              min="1.05"
                              value={dp.odds}
                              onChange={(e) => updateDraftPick(idx, "odds", e.target.value)}
                              required
                            />
                          </div>
                          <div className="field">
                            <label>Kickoff</label>
                            <input
                              className="input"
                              value={dp.time}
                              onChange={(e) => updateDraftPick(idx, "time", e.target.value)}
                              required
                            />
                          </div>
                        </div>
                        <div className="formRow">
                          <div className="field">
                            <label>Tag</label>
                            <input
                              className="input"
                              value={dp.tag}
                              onChange={(e) => updateDraftPick(idx, "tag", e.target.value)}
                              required
                            />
                          </div>
                          <div className="field">
                            <label>Confidence %</label>
                            <input
                              className="input"
                              type="number"
                              min="50"
                              max="99"
                              value={dp.confidence}
                              onChange={(e) =>
                                updateDraftPick(idx, "confidence", e.target.value)
                              }
                              required
                            />
                          </div>
                        </div>
                        <div className="field">
                          <label>Executive Summary</label>
                          <textarea
                            className="textarea"
                            rows={2}
                            value={dp.summary}
                            onChange={(e) => updateDraftPick(idx, "summary", e.target.value)}
                            required
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="submit"
                  className="goldbtn"
                  style={{ marginTop: 18 }}
                  disabled={busy}
                >
                  {busy ? "Publishing..." : "Publish Daily Three Edition"} <span>↗</span>
                </button>
              </form>
            )}

            {activeTab === "pay-after" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 20, marginTop: 18 }}>
                {/* 1. User Access Management */}
                <div className="panelBox">
                  <div className="panelTitle">
                    <span>USER PAY-AFTER ACCESS CONTROL</span>
                    <small>OPEN OR REVOKE PER USER</small>
                  </div>
                  <p className="muted" style={{ fontSize: 12, marginBottom: 12 }}>
                    Open Pay After Matches access for specific members so they can view
                    the exclusive matches you provide on{" "}
                    <Link href="/pay-after" style={{ color: "var(--gold)" }}>
                      /pay-after
                    </Link>
                    .
                  </p>
                  <div className="field" style={{ maxWidth: 360, marginBottom: 14 }}>
                    <input
                      className="input"
                      placeholder="Filter users by name or email..."
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                    />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {payAfterUsers
                      .filter((u) => {
                        const q = userSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          u.name.toLowerCase().includes(q) ||
                          u.email.toLowerCase().includes(q)
                        );
                      })
                      .map((u) => (
                        <div
                          key={u.id}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 12,
                            flexWrap: "wrap",
                            padding: 12,
                            background: "#0e110f",
                            border: "1px solid #242924",
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13 }}>
                              {u.name}{" "}
                              <span
                                className={`outcomeBadge ${
                                  u.payAfterAccess ? "outcome-won" : "outcome-void"
                                }`}
                                style={{ marginLeft: 8 }}
                              >
                                {u.payAfterAccess ? "ACCESS OPEN" : "LOCKED"}
                              </span>
                            </div>
                            <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>
                              {u.email} • Role: {u.role.toUpperCase()} • Tier: {u.tier.toUpperCase()}
                            </div>
                          </div>
                          <button
                            type="button"
                            className={u.payAfterAccess ? "ghostBtn" : "goldbtn"}
                            disabled={busy}
                            onClick={() =>
                              handleToggleUserPayAfter(u.id, !u.payAfterAccess)
                            }
                          >
                            {u.payAfterAccess ? "Revoke Access" : "Open Access ↗"}
                          </button>
                        </div>
                      ))}
                  </div>
                </div>

                {/* 2. Provide New Pay After Match */}
                <form onSubmit={handleCreatePayAfterMatch} className="panelBox">
                  <div className="panelTitle">
                    <span>PROVIDE PAY-AFTER MATCH</span>
                    <small>VISIBLE TO OPENED USERS ONLY</small>
                  </div>
                  <div className="formRow">
                    <div className="field">
                      <label>Match Date</label>
                      <input
                        className="input"
                        type="date"
                        value={paDate}
                        onChange={(e) => setPaDate(e.target.value)}
                        required
                      />
                    </div>
                    <div className="field">
                      <label>League</label>
                      <input
                        className="input"
                        value={paLeague}
                        onChange={(e) => setPaLeague(e.target.value)}
                        placeholder="PREMIER LEAGUE"
                        required
                      />
                    </div>
                    <div className="field">
                      <label>Kickoff Time</label>
                      <input
                        className="input"
                        value={paTime}
                        onChange={(e) => setPaTime(e.target.value)}
                        placeholder="20:00"
                        required
                      />
                    </div>
                  </div>
                  <div className="formRow">
                    <div className="field">
                      <label>Home Team</label>
                      <input
                        className="input"
                        value={paHome}
                        onChange={(e) => setPaHome(e.target.value)}
                        placeholder="Real Madrid"
                        required
                      />
                    </div>
                    <div className="field">
                      <label>Away Team</label>
                      <input
                        className="input"
                        value={paAway}
                        onChange={(e) => setPaAway(e.target.value)}
                        placeholder="Sevilla"
                        required
                      />
                    </div>
                  </div>
                  <div className="formRow">
                    <div className="field">
                      <label>Market / Selection</label>
                      <input
                        className="input"
                        value={paMarket}
                        onChange={(e) => setPaMarket(e.target.value)}
                        placeholder="Real Madrid -1.0 Asian Handicap"
                        required
                      />
                    </div>
                    <div className="field">
                      <label>Odds</label>
                      <input
                        className="input"
                        type="number"
                        step="0.01"
                        min="1.05"
                        value={paOdds}
                        onChange={(e) => setPaOdds(e.target.value)}
                        required
                      />
                    </div>
                    <div className="field">
                      <label>Fee After Win ($)</label>
                      <input
                        className="input"
                        type="number"
                        step="1"
                        min="1"
                        value={paFee}
                        onChange={(e) => setPaFee(e.target.value)}
                        required
                      />
                    </div>
                    <div className="field">
                      <label>Confidence %</label>
                      <input
                        className="input"
                        type="number"
                        min="50"
                        max="99"
                        value={paConfidence}
                        onChange={(e) => setPaConfidence(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div className="field">
                    <label>Analyst Note</label>
                    <textarea
                      className="textarea"
                      rows={2}
                      value={paNote}
                      onChange={(e) => setPaNote(e.target.value)}
                      placeholder="Key tactical edge or injury report..."
                    />
                  </div>
                  <button
                    type="submit"
                    className="goldbtn"
                    style={{ marginTop: 14 }}
                    disabled={busy}
                  >
                    {busy ? "Saving..." : "Publish Pay-After Match"} <span>↗</span>
                  </button>
                </form>

                {/* 3. Settle & Track Payments */}
                <div className="panelBox">
                  <div className="panelTitle">
                    <span>PROVIDED PAY-AFTER MATCHES &amp; SETTLEMENT</span>
                    <small>{payAfterMatches.length} TOTAL</small>
                  </div>
                  {payAfterMatches.length === 0 ? (
                    <p className="muted" style={{ fontSize: 12 }}>
                      No pay-after matches created yet.
                    </p>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                      {payAfterMatches.map((m) => {
                        const openedMembers = payAfterUsers.filter(
                          (u) => u.payAfterAccess && u.role !== "analyst"
                        );

                        return (
                          <div
                            key={m.id}
                            style={{
                              padding: 14,
                              background: "#0e110f",
                              border: "1px solid #242924",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                gap: 12,
                                flexWrap: "wrap",
                              }}
                            >
                              <div>
                                <div style={{ fontWeight: 700, fontSize: 13 }}>
                                  {m.home} vs {m.away}{" "}
                                  <span
                                    className={`outcomeBadge outcome-${m.outcome}`}
                                    style={{ marginLeft: 8 }}
                                  >
                                    {m.outcome} {m.finalScore ? `(${m.finalScore})` : ""}
                                  </span>
                                </div>
                                <div
                                  style={{
                                    fontSize: 11,
                                    color: "var(--muted)",
                                    marginTop: 4,
                                  }}
                                >
                                  {m.league} • {m.matchDate} {m.time} • {m.market} @{" "}
                                  {m.odds.toFixed(2)} • Fee: ${m.fee.toFixed(2)}
                                </div>
                              </div>

                              <div
                                style={{
                                  display: "flex",
                                  gap: 6,
                                  alignItems: "center",
                                  flexWrap: "wrap",
                                }}
                              >
                                <input
                                  className="calcInput"
                                  placeholder={m.finalScore ?? "Score 2 - 0"}
                                  value={paScoreInputs[m.id] ?? m.finalScore ?? ""}
                                  onChange={(e) =>
                                    setPaScoreInputs((prev) => ({
                                      ...prev,
                                      [m.id]: e.target.value,
                                    }))
                                  }
                                />
                                {(["won", "lost", "void", "pending"] as PickOutcome[]).map(
                                  (out) => (
                                    <button
                                      key={out}
                                      type="button"
                                      className={`ghostBtn ${
                                        m.outcome === out ? "active" : ""
                                      }`}
                                      disabled={busy}
                                      onClick={() => handleSettlePayAfterMatch(m.id, out)}
                                    >
                                      {out.toUpperCase()}
                                    </button>
                                  )
                                )}
                                <button
                                  type="button"
                                  className="ghostBtn"
                                  disabled={busy}
                                  onClick={() => handleDeletePayAfterMatch(m.id)}
                                  title="Delete match"
                                >
                                  DELETE
                                </button>
                              </div>
                            </div>

                            {m.outcome === "won" && openedMembers.length > 0 && (
                              <div
                                style={{
                                  marginTop: 12,
                                  paddingTop: 10,
                                  borderTop: "1px solid #1e231e",
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: 6,
                                }}
                              >
                                <div
                                  style={{
                                    fontSize: 9,
                                    letterSpacing: 1.4,
                                    color: "var(--gold)",
                                    fontWeight: 700,
                                  }}
                                >
                                  POST-WIN MEMBER PAYMENTS (${m.fee.toFixed(2)})
                                </div>
                                {openedMembers.map((member) => {
                                  const payment = payAfterPayments.find(
                                    (p) => p.matchId === m.id && p.userId === member.id
                                  );
                                  return (
                                    <div
                                      key={member.id}
                                      style={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                        fontSize: 11,
                                      }}
                                    >
                                      <span>
                                        {member.name} ({member.email})
                                      </span>
                                      {payment ? (
                                        <span style={{ color: "var(--win)", fontWeight: 700 }}>
                                          ✓ PAID
                                        </span>
                                      ) : (
                                        <button
                                          type="button"
                                          className="ghostBtn"
                                          disabled={busy}
                                          onClick={() =>
                                            handleAdminMarkPaid(m.id, member.id)
                                          }
                                        >
                                          Mark Paid
                                        </button>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "messages" && (
              <div className="panelBox" style={{ marginTop: 18 }}>
                <div className="panelTitle">
                  <span>USER SUPPORT &amp; M-PESA MESSAGES</span>
                  <small>{adminMessages.length} TOTAL</small>
                </div>

                {adminMessages.length === 0 ? (
                  <p className="muted" style={{ fontSize: 12 }}>
                    No messages from users yet. Messages sent via{" "}
                    <Link href="/chat" style={{ color: "var(--gold)" }}>
                      /chat
                    </Link>{" "}
                    will appear here.
                  </p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    {adminMessages.map((msg) => (
                      <div
                        key={msg.id}
                        style={{
                          padding: 14,
                          background: "#0e110f",
                          border: "1px solid #242924",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 10,
                            flexWrap: "wrap",
                          }}
                        >
                          <div>
                            <strong style={{ fontSize: 13 }}>{msg.senderName}</strong>{" "}
                            <span style={{ fontSize: 11, color: "var(--muted)" }}>
                              ({msg.senderEmail})
                            </span>
                            <div
                              style={{
                                fontSize: 11,
                                color: "var(--gold)",
                                marginTop: 3,
                              }}
                            >
                              {msg.subject}
                            </div>
                          </div>
                          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                            <span
                              className={`outcomeBadge ${
                                msg.status === "replied"
                                  ? "outcome-won"
                                  : msg.status === "read"
                                    ? "outcome-void"
                                    : "outcome-pending"
                              }`}
                            >
                              {msg.status}
                            </span>
                            {msg.status === "unread" && (
                              <button
                                type="button"
                                className="ghostBtn"
                                disabled={busy}
                                onClick={() => handleMarkMessageRead(msg.id)}
                              >
                                Mark Read
                              </button>
                            )}
                          </div>
                        </div>

                        <p
                          style={{
                            fontSize: 12,
                            lineHeight: 1.6,
                            marginTop: 10,
                            color: "var(--ink)",
                          }}
                        >
                          {msg.message}
                        </p>
                        <div style={{ fontSize: 10, color: "var(--muted)" }}>
                          Received {new Date(msg.createdAt).toLocaleString()}
                        </div>

                        {msg.adminReply && (
                          <div
                            style={{
                              marginTop: 10,
                              padding: 10,
                              background: "rgba(100, 184, 130, 0.08)",
                              border: "1px solid rgba(100, 184, 130, 0.35)",
                              fontSize: 12,
                            }}
                          >
                            <strong style={{ color: "var(--win)", fontSize: 10 }}>
                              YOUR REPLY:
                            </strong>{" "}
                            {msg.adminReply}
                          </div>
                        )}

                        <div
                          style={{
                            display: "flex",
                            gap: 8,
                            marginTop: 10,
                            flexWrap: "wrap",
                          }}
                        >
                          <input
                            className="input"
                            style={{ flex: 1, minWidth: 220 }}
                            placeholder="Write a reply to this user..."
                            value={replyInputs[msg.id] ?? ""}
                            onChange={(e) =>
                              setReplyInputs((prev) => ({
                                ...prev,
                                [msg.id]: e.target.value,
                              }))
                            }
                          />
                          <button
                            type="button"
                            className="goldbtn"
                            disabled={busy || !(replyInputs[msg.id] ?? "").trim()}
                            onClick={() => handleReplyMessage(msg.id)}
                          >
                            Send Reply <span>↗</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === "users" && (
              <div className="panelBox" style={{ marginTop: 18 }}>
                <div className="panelTitle">
                  <span>USER ACCOUNTS, MEMBERSHIPS &amp; PAYMENT ACTIVATION</span>
                  <small>{adminUsers.length} USERS</small>
                </div>
                <p className="muted" style={{ fontSize: 12, marginBottom: 12 }}>
                  Activate or upgrade a user&apos;s plan after confirming M-Pesa (
                  {settingsForm.mpesaNumber}) or Binance ({settingsForm.binanceId})
                  payment, or toggle Pay After Matches access.
                </p>

                <div className="field" style={{ maxWidth: 360, marginBottom: 14 }}>
                  <input
                    className="input"
                    placeholder="Search users by name or email..."
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                  />
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {adminUsers
                    .filter((u) => {
                      const q = memberSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        u.name.toLowerCase().includes(q) ||
                        u.email.toLowerCase().includes(q)
                      );
                    })
                    .map((u) => (
                      <div
                        key={u.id}
                        style={{
                          padding: 14,
                          background: "#0e110f",
                          border: "1px solid #242924",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 12,
                            flexWrap: "wrap",
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13 }}>
                              {u.name}{" "}
                              <span
                                className={`outcomeBadge ${
                                  u.tier !== "none" ? "outcome-won" : "outcome-void"
                                }`}
                                style={{ marginLeft: 8 }}
                              >
                                {u.tier.toUpperCase()}
                              </span>
                              <span
                                className={`outcomeBadge ${
                                  u.payAfterAccess ? "outcome-won" : "outcome-void"
                                }`}
                                style={{ marginLeft: 6 }}
                              >
                                {u.payAfterAccess ? "PAY-AFTER OPEN" : "PAY-AFTER LOCKED"}
                              </span>
                            </div>
                            <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>
                              {u.email} • Role: {u.role.toUpperCase()} • Invoices:{" "}
                              {u.invoices.length} • Tracked Bets: {u.trackedBetsCount}
                              {u.tierExpiresAt
                                ? ` • Expires ${u.tierExpiresAt.slice(0, 10)}`
                                : ""}
                            </div>
                          </div>

                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            {(["none", "daily", "weekly", "monthly"] as MembershipTier[]).map(
                              (t) => (
                                <button
                                  key={t}
                                  type="button"
                                  className={`ghostBtn ${u.tier === t ? "active" : ""}`}
                                  disabled={busy}
                                  onClick={() =>
                                    handleUpdateUserMembership(u.id, { tier: t })
                                  }
                                >
                                  {t === "none" ? "FREE" : t.toUpperCase()}
                                </button>
                              )
                            )}
                            <button
                              type="button"
                              className={u.payAfterAccess ? "ghostBtn" : "goldbtn"}
                              disabled={busy}
                              onClick={() =>
                                handleUpdateUserMembership(u.id, {
                                  payAfterAccess: !u.payAfterAccess,
                                })
                              }
                            >
                              {u.payAfterAccess ? "Revoke Pay-After" : "Open Pay-After"}
                            </button>
                          </div>
                        </div>

                        {u.invoices.length > 0 && (
                          <div style={{ marginTop: 10, fontSize: 11, color: "var(--muted)" }}>
                            Latest payment:{" "}
                            <strong style={{ color: "var(--ink)" }}>
                              {u.invoices[0].planName} (${u.invoices[0].amount})
                            </strong>{" "}
                            via {u.invoices[0].paymentMethod} on{" "}
                            {u.invoices[0].date.slice(0, 10)}
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            )}

            {activeTab === "settings" && (
              <form
                onSubmit={handleSaveSiteSettings}
                className="panelBox"
                style={{ marginTop: 18 }}
              >
                <div className="panelTitle">
                  <span>SITE-WIDE PRICING, PAYMENTS &amp; EDITION SETTINGS</span>
                  <small>LIVE CONFIGURATION</small>
                </div>

                <div className="formRow">
                  <div className="field">
                    <label>Active Today Edition Date</label>
                    <select
                      className="input"
                      value={settingsTodayDate}
                      onChange={(e) => setSettingsTodayDate(e.target.value)}
                    >
                      {editions.map((ed) => (
                        <option key={ed.date} value={ed.date}>
                          {ed.date} — {ed.dayLabel} ({ed.dateShort})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Daily Pass Price ($)</label>
                    <input
                      className="input"
                      type="number"
                      min="1"
                      step="1"
                      value={settingsForm.dailyPrice}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({
                          ...prev,
                          dailyPrice: Number(e.target.value),
                        }))
                      }
                      required
                    />
                  </div>
                  <div className="field">
                    <label>Weekly Access Price ($)</label>
                    <input
                      className="input"
                      type="number"
                      min="1"
                      step="1"
                      value={settingsForm.weeklyPrice}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({
                          ...prev,
                          weeklyPrice: Number(e.target.value),
                        }))
                      }
                      required
                    />
                  </div>
                  <div className="field">
                    <label>Monthly Access Price ($)</label>
                    <input
                      className="input"
                      type="number"
                      min="1"
                      step="1"
                      value={settingsForm.monthlyPrice}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({
                          ...prev,
                          monthlyPrice: Number(e.target.value),
                        }))
                      }
                      required
                    />
                  </div>
                </div>

                <div className="formRow">
                  <div className="field">
                    <label>M-Pesa Safaricom Number</label>
                    <input
                      className="input"
                      value={settingsForm.mpesaNumber}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({
                          ...prev,
                          mpesaNumber: e.target.value,
                        }))
                      }
                      required
                    />
                  </div>
                  <div className="field">
                    <label>Crypto Binance Transfer ID</label>
                    <input
                      className="input"
                      value={settingsForm.binanceId}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({
                          ...prev,
                          binanceId: e.target.value,
                        }))
                      }
                      required
                    />
                  </div>
                  <div className="field">
                    <label>Admin Telegram Username</label>
                    <input
                      className="input"
                      value={settingsForm.telegramHandle}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({
                          ...prev,
                          telegramHandle: e.target.value,
                        }))
                      }
                      required
                    />
                  </div>
                </div>

                <div className="field">
                  <label>Payment Confirmation Caution Notice</label>
                  <textarea
                    className="textarea"
                    rows={2}
                    value={settingsForm.paymentCaution}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        paymentCaution: e.target.value,
                      }))
                    }
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="goldbtn"
                  style={{ marginTop: 14 }}
                  disabled={busy}
                >
                  {busy ? "Saving..." : "Save Site Settings"} <span>↗</span>
                </button>
              </form>
            )}
          </div>
        )}
      </section>

      <SiteFooter />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={(signedIn) => {
          setUser(signedIn);
          if (signedIn.role === "analyst") {
            void loadPayAfterAdminData();
          }
        }}
      />
    </main>
  );
}
