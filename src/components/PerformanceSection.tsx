"use client";

import { useState } from "react";
import type { DailyEdition, OddsFormat, PerformanceSummary } from "@/lib/types";
import { formatOdds, settlePickUnits } from "@/lib/utils";

interface PerformanceSectionProps {
  performance: PerformanceSummary;
  editions: DailyEdition[];
  oddsFormat: OddsFormat;
}

export default function PerformanceSection({
  performance,
  editions,
  oddsFormat,
}: PerformanceSectionProps) {
  const [showLedger, setShowLedger] = useState(false);

  const settledRows = editions
    .flatMap((ed) =>
      ed.picks
        .filter((p) => p.outcome !== "pending")
        .map((p) => ({ ...p, dateShort: ed.dateShort }))
    )
    .sort((a, b) => b.editionDate.localeCompare(a.editionDate));

  // Build SVG path for equity curve
  const points = performance.equityCurve;
  const width = 560;
  const height = 180;
  const padX = 24;
  const padY = 22;

  const minVal = Math.min(0, ...points.map((p) => p.cumulativeUnits));
  const maxVal = Math.max(1, ...points.map((p) => p.cumulativeUnits));
  const range = Math.max(0.5, maxVal - minVal);

  const coords = points.map((pt, idx) => {
    const x =
      points.length <= 1
        ? width / 2
        : padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y =
      height - padY - ((pt.cumulativeUnits - minVal) / range) * (height - padY * 2);
    return { x, y, ...pt };
  });

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const areaPath =
    coords.length > 0
      ? `M ${coords[0].x},${height - padY} L ${coords
          .map((c) => `${c.x},${c.y}`)
          .join(" L ")} L ${coords[coords.length - 1].x},${height - padY} Z`
      : "";

  return (
    <section className="section wrap performance" id="performance">
      <div className="sectionHead">
        <div>
          <div className="eyebrow">ACCOUNTABILITY MATTERS</div>
          <h2>
            Proof over <em>promises.</em>
          </h2>
          <p className="muted">
            A clear record is more valuable than a loud claim. Every settled pick is
            audited below.
          </p>
        </div>
        <button
          type="button"
          className="ghostBtn"
          onClick={() => setShowLedger((prev) => !prev)}
        >
          {showLedger ? "Hide settled ledger ↑" : "View settled ledger ↓"}
        </button>
      </div>

      <div className="stats">
        <div>
          <small>DAILY SELECTIONS</small>
          <b>03</b>
          <span>Focused shortlist</span>
        </div>
        <div>
          <small>AVG COMBINED ODDS</small>
          <b>{performance.avgCombinedOdds.toFixed(2)}x</b>
          <span>5.00+ target benchmark</span>
        </div>
        <div>
          <small>NET RETURN (1u)</small>
          <b>
            {performance.netUnits >= 0 ? "+" : ""}
            {performance.netUnits.toFixed(2)}u
          </b>
          <span>{performance.roiPercent}% verified ROI</span>
        </div>
        <div>
          <small>LIVE WIN RATE</small>
          <b>{performance.winRate}%</b>
          <span>
            {performance.wins}W · {performance.losses}L · {performance.voids}V (
            {performance.totalSettled} settled)
          </span>
        </div>
      </div>

      <div className="perfGrid">
        <div className="panelBox">
          <div className="panelTitle">
            <span>CUMULATIVE UNIT PROGRESSION</span>
            <small>
              STREAK: <strong style={{ color: "var(--gold)" }}>{performance.currentStreak}</strong>
            </small>
          </div>

          {coords.length > 0 ? (
            <svg
              viewBox={`0 0 ${width} ${height}`}
              style={{ width: "100%", height: "auto", display: "block" }}
            >
              <defs>
                <linearGradient id="mwGoldGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#d6ad61" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#d6ad61" stopOpacity="0.01" />
                </linearGradient>
              </defs>
              <line
                x1={padX}
                y1={height - padY}
                x2={width - padX}
                y2={height - padY}
                stroke="#292e29"
                strokeWidth="1"
              />
              {areaPath && <path d={areaPath} fill="url(#mwGoldGrad)" />}
              <polyline
                fill="none"
                stroke="#d6ad61"
                strokeWidth="2.5"
                points={polyline}
              />
              {coords.map((c) => (
                <g key={c.date}>
                  <circle cx={c.x} cy={c.y} r="4" fill="#0b0d0c" stroke="#f0cf8a" strokeWidth="2" />
                  <text
                    x={c.x}
                    y={height - 5}
                    textAnchor="middle"
                    fill="#8f958c"
                    fontSize="9"
                  >
                    {c.label}
                  </text>
                  <text
                    x={c.x}
                    y={c.y - 10}
                    textAnchor="middle"
                    fill="#f1f0eb"
                    fontSize="9"
                  >
                    {c.cumulativeUnits >= 0 ? "+" : ""}
                    {c.cumulativeUnits.toFixed(2)}u
                  </text>
                </g>
              ))}
            </svg>
          ) : (
            <p className="muted">Awaiting settled editions.</p>
          )}
        </div>

        <div className="panelBox">
          <div className="panelTitle">
            <span>BY COMPETITION & MARKET</span>
            <small>AVG ODDS {formatOdds(performance.avgSingleOdds, oddsFormat)}</small>
          </div>
          <div className="breakdownList">
            {performance.byLeague.slice(0, 4).map((lg) => (
              <div key={lg.league} className="breakdownRow">
                <div>
                  <div style={{ fontWeight: 600 }}>{lg.league}</div>
                  <small style={{ color: "var(--muted)", fontSize: 10 }}>
                    {lg.wins}W-{lg.losses}L-{lg.voids}V
                  </small>
                </div>
                <span style={{ color: "var(--muted)", fontSize: 10 }}>{lg.winRate}%</span>
                <strong
                  style={{
                    color: lg.netUnits >= 0 ? "var(--win)" : "var(--loss)",
                  }}
                >
                  {lg.netUnits >= 0 ? "+" : ""}
                  {lg.netUnits.toFixed(2)}u
                </strong>
              </div>
            ))}
          </div>

          <div
            style={{
              marginTop: 16,
              paddingTop: 12,
              borderTop: "1px solid var(--line)",
              display: "flex",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            {performance.byMarket.map((mk) => (
              <span key={mk.tag} className="tag" style={{ fontSize: 8 }}>
                {mk.tag}: {mk.winRate}% ({mk.netUnits >= 0 ? "+" : ""}
                {mk.netUnits.toFixed(2)}u)
              </span>
            ))}
          </div>
        </div>
      </div>

      {showLedger && (
        <div className="panelBox" style={{ marginTop: 18, overflowX: "auto" }}>
          <div className="panelTitle">
            <span>TRANSPARENT SETTLED LEDGER</span>
            <small>ALL VERIFIED SELECTIONS</small>
          </div>
          <table className="ledgerTable">
            <thead>
              <tr>
                <th>Date</th>
                <th>Competition</th>
                <th>Fixture</th>
                <th>Market</th>
                <th>Odds</th>
                <th>Score</th>
                <th>Result</th>
                <th>Net (1u)</th>
              </tr>
            </thead>
            <tbody>
              {settledRows.map((row) => {
                const units = settlePickUnits(row);
                return (
                  <tr key={row.id}>
                    <td>{row.dateShort}</td>
                    <td>{row.league}</td>
                    <td>
                      {row.home} vs {row.away}
                    </td>
                    <td>{row.market}</td>
                    <td>{formatOdds(row.odds, oddsFormat)}</td>
                    <td>{row.finalScore ?? "—"}</td>
                    <td>
                      <span className={`outcomeBadge outcome-${row.outcome}`}>
                        {row.outcome}
                      </span>
                    </td>
                    <td
                      style={{
                        color:
                          units > 0
                            ? "var(--win)"
                            : units < 0
                            ? "var(--loss)"
                            : "var(--muted)",
                        fontWeight: 700,
                      }}
                    >
                      {units > 0 ? `+${units.toFixed(2)}u` : `${units.toFixed(2)}u`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
