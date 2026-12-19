"use client";

import { useState } from "react";

const PRINCIPLES = [
  {
    num: "01",
    title: "Research-led",
    summary: "Form, match context and market selection considered together.",
    detail:
      "Every shortlist candidate clears a 5-point screen: non-penalty expected goals differential (npxGD), home/away tactical rest-defense, referee card/tempo profile, confirmed squad availability, and closing-line value against sharp Pinnacle benchmarks.",
  },
  {
    num: "02",
    title: "Three, not thirty",
    summary: "A deliberately focused daily shortlist instead of endless picks.",
    detail:
      "Volume dilutes edge. Publishing strictly three selections forces hard prioritization—leaving out marginal 50/50 fixtures so members stake cleanly with disciplined 1–2% bankroll units.",
  },
  {
    num: "03",
    title: "Transparent results",
    summary: "Track settled selections honestly, including losses and voids.",
    detail:
      "No deleted slips, no retroactive line adjustments. Every pick is timestamped prior to kickoff and settled publicly against the recorded score—including Asian Handicap pushes and losses.",
  },
];

export default function ApproachSection() {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(0);
  const [bankroll, setBankroll] = useState<number>(1000);
  const [unitPct, setUnitPct] = useState<number>(2);

  const recommendedUnit = ((bankroll * unitPct) / 100).toFixed(2);
  const dailyMaxExposure = (Number(recommendedUnit) * 3).toFixed(2);

  return (
    <section className="approach" id="approach">
      <div className="wrap approachInner">
        <div>
          <div className="eyebrow">THE MORE WINS STANDARD</div>
          <h2>
            Less noise.
            <br />
            <em>More method.</em>
          </h2>
          <p>
            We believe a good football pick starts long before kickoff. Our
            approach puts research, context and transparency ahead of hype.
          </p>

          <div
            style={{
              padding: 18,
              background: "#0d100e",
              border: "1px solid #2b312b",
              marginBottom: 24,
              maxWidth: 400,
            }}
          >
            <div className="eyebrow" style={{ marginBottom: 10 }}>
              BANKROLL UNIT DISCIPLINE
            </div>
            <div className="formRow">
              <div>
                <label
                  htmlFor="bankroll-input"
                  style={{
                    fontSize: 8,
                    letterSpacing: 1.2,
                    color: "var(--muted)",
                    display: "block",
                    marginBottom: 4,
                  }}
                >
                  BANKROLL ($)
                </label>
                <input
                  id="bankroll-input"
                  className="input"
                  type="number"
                  min={50}
                  step={50}
                  value={bankroll}
                  onChange={(e) => setBankroll(Math.max(50, Number(e.target.value) || 50))}
                />
              </div>
              <div>
                <label
                  htmlFor="unit-pct-input"
                  style={{
                    fontSize: 8,
                    letterSpacing: 1.2,
                    color: "var(--muted)",
                    display: "block",
                    marginBottom: 4,
                  }}
                >
                  UNIT % (1-5%)
                </label>
                <input
                  id="unit-pct-input"
                  className="input"
                  type="number"
                  min={0.5}
                  max={5}
                  step={0.5}
                  value={unitPct}
                  onChange={(e) =>
                    setUnitPct(Math.min(5, Math.max(0.5, Number(e.target.value) || 1)))
                  }
                />
              </div>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginTop: 12,
                paddingTop: 10,
                borderTop: "1px solid var(--line)",
                fontSize: 11,
              }}
            >
              <span>
                1u Stake: <strong style={{ color: "var(--gold)" }}>${recommendedUnit}</strong>
              </span>
              <span>
                3-Pick Max: <strong>${dailyMaxExposure}</strong>
              </span>
            </div>
          </div>

          <a className="textlink" href="#plans">
            Discover membership ↗
          </a>
        </div>

        <div className="principles">
          {PRINCIPLES.map((item, idx) => {
            const isOpen = expandedIndex === idx;
            return (
              <div
                key={item.num}
                onClick={() => setExpandedIndex(isOpen ? null : idx)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setExpandedIndex(isOpen ? null : idx);
                  }
                }}
              >
                <b>{item.num}</b>
                <section>
                  <strong>{item.title}</strong>
                  <p>{item.summary}</p>
                </section>
                <span>{isOpen ? "↓" : "↗"}</span>
                {isOpen && <div className="principleDetail">{item.detail}</div>}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
