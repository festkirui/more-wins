"use client";

import Link from "next/link";
import { useState } from "react";
import AuthModal from "./AuthModal";
import SiteFooter from "./SiteFooter";
import SiteHeader from "./SiteHeader";
import type { DailyEdition, PickOutcome, PublicUser } from "@/lib/types";

interface AdminDeskClientProps {
  initialUser: PublicUser | null;
  initialTodayDate: string;
  initialEditions: DailyEdition[];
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
}: AdminDeskClientProps) {
  const [user, setUser] = useState<PublicUser | null>(initialUser);
  const [editions, setEditions] = useState<DailyEdition[]>(initialEditions);
  const [todayDate, setTodayDate] = useState(initialTodayDate);
  const [activeTab, setActiveTab] = useState<"settle" | "publish">("settle");
  const [authOpen, setAuthOpen] = useState(false);

  const [scoreInputs, setScoreInputs] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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
      }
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
      <SiteHeader user={user} onOpenAuth={() => setAuthOpen(true)} />

      <section className="wrap subpageWrap">
        <div className="sectionHead">
          <div>
            <div className="eyebrow">ANALYST PUBLISHING STUDIO</div>
            <h2>
              Analyst <em>Desk.</em>
            </h2>
            <p className="muted">
              Publish Daily Three editions, enter final match scores, and settle
              outcomes to update live track-record metrics across the platform.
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
              <div className="tabs">
                <button
                  type="button"
                  className={activeTab === "settle" ? "active" : ""}
                  onClick={() => setActiveTab("settle")}
                >
                  Settle &amp; Audit Editions
                </button>
                <button
                  type="button"
                  className={activeTab === "publish" ? "active" : ""}
                  onClick={() => setActiveTab("publish")}
                >
                  Publish New Daily Three
                </button>
              </div>
              <span className="status">
                <i /> ACTIVE TODAY EDITION: {todayDate}
              </span>
            </div>

            {error && <div className="errorBox">{error}</div>}
            {feedback && <div className="successBox">{feedback}</div>}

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
          </div>
        )}
      </section>

      <SiteFooter />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={(signedIn) => setUser(signedIn)}
      />
    </main>
  );
}
