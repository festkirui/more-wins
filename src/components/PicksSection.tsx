"use client";

import { useMemo, useState } from "react";
import type { DailyEdition, MatchPick, OddsFormat, PublicUser } from "@/lib/types";
import { computeCombinedOdds, formatOdds, settlePickUnits } from "@/lib/utils";
import FixturePicksList from "@/components/FixturePicksList";

interface PicksSectionProps {
  todayDate: string;
  editions: DailyEdition[];
  user: PublicUser | null;
  oddsFormat: OddsFormat;
  onSelectPick: (pick: MatchPick) => void;
  onOpenAuth: () => void;
  onOpenCheckout: () => void;
  onUserUpdated: (user: PublicUser) => void;
}

export default function PicksSection({
  todayDate,
  editions,
  user,
  oddsFormat,
  onSelectPick,
  onOpenAuth,
  onOpenCheckout,
  onUserUpdated,
}: PicksSectionProps) {
  const [tab, setTab] = useState<"Today" | "Yesterday" | "Archive">("Today");
  const [stake, setStake] = useState<number>(25);
  const [stakeMode, setStakeMode] = useState<"treble" | "singles">("treble");
  const [searchQuery, setSearchQuery] = useState("");
  const [leagueFilter, setLeagueFilter] = useState("ALL");
  const [outcomeFilter, setOutcomeFilter] = useState("ALL");

  const todayEdition = useMemo(
    () => editions.find((e) => e.date === todayDate) ?? editions[0],
    [editions, todayDate]
  );

  const yesterdayEdition = useMemo(() => {
    const others = editions.filter((e) => e.date !== todayEdition?.date);
    return others[0] ?? todayEdition;
  }, [editions, todayEdition]);

  const archiveEditions = useMemo(
    () => editions.filter((e) => e.date !== todayEdition?.date),
    [editions, todayEdition]
  );

  const allLeagues = useMemo(() => {
    const set = new Set<string>();
    archiveEditions.forEach((ed) => ed.picks.forEach((p) => set.add(p.league)));
    return ["ALL", ...Array.from(set).sort()];
  }, [archiveEditions]);

  const filteredArchive = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return archiveEditions
      .map((ed) => {
        const matchingPicks = ed.picks.filter((p) => {
          if (leagueFilter !== "ALL" && p.league !== leagueFilter) return false;
          if (outcomeFilter !== "ALL" && p.outcome !== outcomeFilter) return false;
          if (
            q &&
            !`${p.home} ${p.away} ${p.market} ${p.league} ${p.tag}`
              .toLowerCase()
              .includes(q)
          ) {
            return false;
          }
          return true;
        });
        return { ...ed, picks: matchingPicks };
      })
      .filter((ed) => ed.picks.length > 0);
  }, [archiveEditions, leagueFilter, outcomeFilter, searchQuery]);

  const activeEdition = tab === "Today" ? todayEdition : yesterdayEdition;
  const combinedDecimal = computeCombinedOdds(activeEdition?.picks ?? []);
  const impliedProb = combinedDecimal > 0 ? ((1 / combinedDecimal) * 100).toFixed(1) : "0";
  const singleSumReturn = (activeEdition?.picks ?? []).reduce(
    (sum, p) => sum + stake * p.odds,
    0
  );
  const potentialReturn =
    stakeMode === "treble" ? stake * combinedDecimal : singleSumReturn;
  const totalOutlay = stakeMode === "treble" ? stake : stake * (activeEdition?.picks.length ?? 3);

  const hasMemberAccess = Boolean(user && (user.tier !== "none" || user.role === "analyst"));

  async function handleToggleSave(pickId: string) {
    if (!user) {
      onOpenAuth();
      return;
    }
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toggleSavePickId: pickId }),
    });
    const data = await res.json();
    if (res.ok && data.user) {
      onUserUpdated(data.user);
    }
  }

  return (
    <section className="section wrap" id="picks">
      <div className="sectionHead">
        <div>
          <div className="eyebrow">YOUR DAILY SHORTLIST</div>
          <h2>
            The Daily <em>Three.</em>
          </h2>
          <p className="muted">
            A focused selection, with the thinking behind every pick.
          </p>
        </div>
        {activeEdition && (
          <div className="datebox">
            <span>{activeEdition.dayLabel}</span>
            <b>{activeEdition.dateShort}</b>
            <small>{activeEdition.editionLabel}</small>
          </div>
        )}
      </div>

      <FixturePicksList />

      <div className="pickToolbar">
        <div className="tabs">
          {(["Today", "Yesterday", "Archive"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={tab === t ? "active" : ""}
            >
              {t}
            </button>
          ))}
        </div>

        <span className="status">
          <i />
          {tab === "Today"
            ? hasMemberAccess
              ? `MEMBER ACCESS UNLOCKED (${user?.tier.toUpperCase()})`
              : "LIVE EDITION • MEMBER ANALYSIS AVAILABLE"
            : tab === "Yesterday"
            ? "SETTLED VERIFIED RESULTS"
            : `${archiveEditions.length} ARCHIVED EDITIONS`}
        </span>
      </div>

      {tab !== "Archive" && activeEdition && (
        <>
          <div className="pickGrid">
            {activeEdition.picks.map((p, idx) => {
              const isSaved = Boolean(user?.savedPickIds.includes(p.id));
              return (
                <article className="pick" key={p.id}>
                  <div className="pickTop">
                    <span>
                      0{idx + 1} / {p.league}
                    </span>
                    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      <span className="tag">{p.tag}</span>
                      {p.outcome !== "pending" && (
                        <span className={`outcomeBadge outcome-${p.outcome}`}>
                          {p.outcome}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="teams">
                    <div className="team">
                      <b>{p.symbol}</b>
                      <span>{p.home}</span>
                    </div>
                    <div className="vs">
                      VS
                      <small>{p.time}</small>
                      {p.finalScore && <span className="scorePill">{p.finalScore}</span>}
                    </div>
                    <div className="team away">
                      <b>{p.awaySymbol}</b>
                      <span>{p.away}</span>
                    </div>
                  </div>

                  <div className="pickMarket">
                    <small>SELECTED MARKET</small>
                    <strong>{p.market}</strong>
                  </div>

                  <div className="pickOdds">
                    <span>{oddsFormat.toUpperCase()} ODDS</span>
                    <b>{formatOdds(p.odds, oddsFormat)}</b>
                  </div>

                  <div className="pickFooterActions">
                    <button
                      type="button"
                      className="ghostBtn"
                      onClick={() => onSelectPick(p)}
                    >
                      {hasMemberAccess || p.outcome !== "pending"
                        ? "Full analysis ↗"
                        : "Preview analysis ↗"}
                    </button>
                    <button
                      type="button"
                      className={`ghostBtn ${isSaved ? "active" : ""}`}
                      onClick={() => handleToggleSave(p.id)}
                    >
                      {isSaved ? "★ Saved" : "☆ Save"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="combined">
            <div>
              <span>
                {tab === "Today" ? "COMBINED MULTIPLIER" : "YESTERDAY NET UNITS"}
              </span>
              <strong>
                {tab === "Today"
                  ? `${combinedDecimal.toFixed(2)}x`
                  : (() => {
                      const units = activeEdition.picks.reduce(
                        (acc, p) => acc + settlePickUnits(p),
                        0
                      );
                      return `${units >= 0 ? "+" : ""}${units.toFixed(2)}u`;
                    })()}
              </strong>
            </div>
            <p>
              {activeEdition.analystNote}
              <br />
              Target combined threshold: {activeEdition.combinedTarget} • Implied{" "}
              {impliedProb}%
            </p>
            <button
              onClick={() => {
                if (activeEdition.picks[0]) {
                  if (hasMemberAccess || tab === "Yesterday") {
                    onSelectPick(activeEdition.picks[0]);
                  } else {
                    onOpenCheckout();
                  }
                }
              }}
            >
              {hasMemberAccess ? "Inspect tactical cards ↗" : "Unlock full analysis ↗"}
            </button>
          </div>

          <div className="calcBar">
            <div className="calcGroup">
              <label>Mode</label>
              <button
                type="button"
                className={`ghostBtn ${stakeMode === "treble" ? "active" : ""}`}
                onClick={() => setStakeMode("treble")}
              >
                3-Fold Combined
              </button>
              <button
                type="button"
                className={`ghostBtn ${stakeMode === "singles" ? "active" : ""}`}
                onClick={() => setStakeMode("singles")}
              >
                3x Equal Singles
              </button>
              <label htmlFor="stake-input">Stake ($)</label>
              <input
                id="stake-input"
                className="calcInput"
                type="number"
                min={1}
                step={5}
                value={stake}
                onChange={(e) => setStake(Math.max(1, Number(e.target.value) || 1))}
              />
            </div>

            <div className="calcReadout">
              <div>
                <small>TOTAL OUTLAY</small>
                <b>${totalOutlay.toFixed(2)}</b>
              </div>
              <div>
                <small>EST. RETURN</small>
                <b>${potentialReturn.toFixed(2)}</b>
              </div>
              <div>
                <small>EST. PROFIT</small>
                <b>+${(potentialReturn - totalOutlay).toFixed(2)}</b>
              </div>
            </div>
          </div>
        </>
      )}

      {tab === "Archive" && (
        <div>
          <div className="archiveFilters">
            <input
              className="input"
              type="text"
              placeholder="Search team, market, league..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <select
              className="select"
              value={leagueFilter}
              onChange={(e) => setLeagueFilter(e.target.value)}
            >
              {allLeagues.map((lg) => (
                <option key={lg} value={lg}>
                  {lg === "ALL" ? "All Leagues" : lg}
                </option>
              ))}
            </select>
            <select
              className="select"
              value={outcomeFilter}
              onChange={(e) => setOutcomeFilter(e.target.value)}
            >
              <option value="ALL">All Outcomes</option>
              <option value="won">Won Only</option>
              <option value="lost">Lost Only</option>
              <option value="void">Void Only</option>
            </select>
          </div>

          <div className="archiveList">
            {filteredArchive.length === 0 ? (
              <div className="panelBox" style={{ marginTop: 12 }}>
                <p className="muted">No archived picks match your current filters.</p>
              </div>
            ) : (
              filteredArchive.map((ed) => {
                const dayUnits = ed.picks.reduce(
                  (sum, p) => sum + settlePickUnits(p),
                  0
                );
                return (
                  <div key={ed.date} className="archiveEditionCard">
                    <div className="archiveEditionHeader">
                      <div>
                        <span className="eyebrow">
                          {ed.dayLabel} • {ed.dateShort}
                        </span>
                        <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>
                          {ed.analystNote}
                        </div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <small
                          style={{
                            fontSize: 8,
                            letterSpacing: 1.2,
                            color: "var(--muted)",
                            display: "block",
                          }}
                        >
                          EDITION P&L (1u SINGLES)
                        </small>
                        <strong
                          style={{
                            font: "700 18px Manrope, sans-serif",
                            color: dayUnits >= 0 ? "var(--win)" : "var(--loss)",
                          }}
                        >
                          {dayUnits >= 0 ? "+" : ""}
                          {dayUnits.toFixed(2)}u
                        </strong>
                      </div>
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
                        gap: 12,
                        marginTop: 14,
                      }}
                    >
                      {ed.picks.map((p) => (
                        <div
                          key={p.id}
                          style={{
                            padding: 14,
                            background: "#0e110f",
                            border: "1px solid #232823",
                            display: "flex",
                            flexDirection: "column",
                            gap: 8,
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              fontSize: 9,
                              color: "var(--muted)",
                            }}
                          >
                            <span>{p.league}</span>
                            <span className={`outcomeBadge outcome-${p.outcome}`}>
                              {p.outcome} {p.finalScore ? `(${p.finalScore})` : ""}
                            </span>
                          </div>
                          <div style={{ fontWeight: 700, fontSize: 13 }}>
                            {p.home} vs {p.away}
                          </div>
                          <div style={{ fontSize: 11, color: "#c2c6be" }}>
                            {p.market} •{" "}
                            <strong style={{ color: "var(--gold)" }}>
                              {formatOdds(p.odds, oddsFormat)}
                            </strong>
                          </div>
                          <button
                            type="button"
                            className="ghostBtn"
                            style={{ alignSelf: "flex-start", marginTop: "auto" }}
                            onClick={() => onSelectPick(p)}
                          >
                            Match report ↗
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      <p className="disclaimer">
        Transparent daily shortlist tracking. Odds are verified at publication and
        settled honestly including wins, losses, and voids.
      </p>
    </section>
  );
}
