"use client";

import { useState } from "react";
import Link from "next/link";
import AnalysisModal from "./AnalysisModal";
import ApproachSection from "./ApproachSection";
import AuthModal from "./AuthModal";
import CheckoutModal, { type PaidTier } from "./CheckoutModal";
import PerformanceSection from "./PerformanceSection";
import PicksSection from "./PicksSection";
import SiteFooter from "./SiteFooter";
import SiteHeader from "./SiteHeader";
import type {
  DailyEdition,
  MatchPick,
  PerformanceSummary,
  PublicUser,
  SiteSettings,
} from "@/lib/types";
import { DEFAULT_SITE_SETTINGS } from "@/lib/seed";

interface HomeClientProps {
  todayDate: string;
  initialEditions: DailyEdition[];
  initialPerformance: PerformanceSummary;
  initialUser: PublicUser | null;
  siteSettings?: SiteSettings;
}

const PLANS: Array<{
  id: PaidTier;
  name: string;
  price: string;
  period: string;
  desc: string;
  features: string[];
  button: string;
  popular?: boolean;
}> = [
  {
    id: "daily",
    name: "Daily Pass",
    price: "$5",
    period: "/ day",
    desc: "A single day of focused football analysis.",
    features: [
      "Today’s 3 selections",
      "Market and odds breakdown",
      "Daily result updates",
    ],
    button: "Get daily access",
  },
  {
    id: "weekly",
    name: "Weekly Access",
    price: "$20",
    period: "/ week",
    desc: "Stay informed throughout the football week.",
    features: [
      "Everything in Daily",
      "7-day member access",
      "Performance history",
    ],
    button: "Choose weekly",
    popular: true,
  },
  {
    id: "monthly",
    name: "Monthly Access",
    price: "$50",
    period: "/ month",
    desc: "For fans who value a consistent routine.",
    features: [
      "Everything in Weekly",
      "30-day member access",
      "Full results archive",
    ],
    button: "Go monthly",
  },
];

export default function HomeClient({
  todayDate,
  initialEditions,
  initialPerformance,
  initialUser,
  siteSettings = DEFAULT_SITE_SETTINGS,
}: HomeClientProps) {
  const [user, setUser] = useState<PublicUser | null>(initialUser);
  const [authOpen, setAuthOpen] = useState(false);
  const [checkoutPlan, setCheckoutPlan] = useState<PaidTier | null>(null);
  const [selectedPick, setSelectedPick] = useState<MatchPick | null>(null);

  const oddsFormat = user?.oddsFormat ?? "decimal";

  return (
    <main>
      <SiteHeader user={user} onOpenAuth={() => setAuthOpen(true)} />

      <section className="hero wrap" id="home">
        <div className="heroText">
          <div className="eyebrow">
            <span /> THE DAILY 3 • EST. FOR THE DISCIPLINED
          </div>
          <h1>
            Three picks.
            <br />
            <em>One clear</em> focus.
          </h1>
          <p className="lead">
            Football analysis built around clarity, consistency and considered
            decisions. No noise. Just the daily three.
          </p>
          <div className="heroActions">
            <a className="goldbtn" href="#picks">
              Explore today&apos;s picks <span>↗</span>
            </a>
            <a className="textlink" href="#approach">
              Our approach <span>↓</span>
            </a>
          </div>
          <div className="heroProof">
            <div className="avatars">
              <b>MW</b>
              <b>3</b>
              <b>+</b>
            </div>
            <span>
              Built for thoughtful football fans
              <br />
              <strong>Analysis first. Always.</strong>
            </span>
          </div>
        </div>

        <div className="heroVisual">
          <div className="stadium" />
          <div className="visualShade" />
          <div className="visualLabel">
            <span>DAILY SELECTION</span>
            <b>
              03 <small>/ 03</small>
            </b>
          </div>
          <div className="visualBottom">
            <div>
              <small>TARGET COMBINED ODDS</small>
              <strong>
                5.00<span>+</span>
              </strong>
            </div>
            <div className="visualIcon">✦</div>
          </div>
          <div className="floatTag">✦ &nbsp; THE DAILY EDGE</div>
        </div>
      </section>

      <section className="ticker">
        <div>
          THOUGHTFUL ANALYSIS <b>✳</b> THREE DAILY SELECTIONS <b>✳</b>{" "}
          TRANSPARENT TRACK RECORD <b>✳</b> FOOTBALL, WITH FOCUS <b>✳</b>{" "}
          THOUGHTFUL ANALYSIS <b>✳</b>
        </div>
      </section>

      <PicksSection
        todayDate={todayDate}
        editions={initialEditions}
        user={user}
        oddsFormat={oddsFormat}
        onSelectPick={(pick) => setSelectedPick(pick)}
        onOpenAuth={() => setAuthOpen(true)}
        onOpenCheckout={() => setCheckoutPlan("weekly")}
        onUserUpdated={setUser}
      />

      <ApproachSection />

      <PerformanceSection
        performance={initialPerformance}
        editions={initialEditions}
        oddsFormat={oddsFormat}
      />

      <section className="plans" id="plans">
        <div className="wrap">
          <div className="center">
            <div className="eyebrow">SIMPLE ACCESS. CLEAR VALUE.</div>
            <h2>
              Choose your <em>membership.</em>
            </h2>
            <p>Get access to the daily shortlist and the analysis behind it.</p>
          </div>

          <div className="planGrid">
            {PLANS.map((plan) => (
              <article
                key={plan.id}
                className={`plan ${plan.popular ? "featured" : ""}`}
              >
                {plan.popular && <div className="popular">MOST POPULAR</div>}
                <small>{plan.name.toUpperCase()}</small>
                <div className="price">
                  {`$${
                    plan.id === "daily"
                      ? siteSettings.dailyPrice
                      : plan.id === "weekly"
                        ? siteSettings.weeklyPrice
                        : siteSettings.monthlyPrice
                  }`}
                  <span>{plan.period}</span>
                </div>
                <p>{plan.desc}</p>
                <hr />
                {plan.features.map((feat) => (
                  <div className="feature" key={feat}>
                    <b>✓</b>
                    {feat}
                  </div>
                ))}
                <button onClick={() => setCheckoutPlan(plan.id)}>
                  {user?.tier === plan.id
                    ? "Active plan (Extend)"
                    : plan.button}{" "}
                  ↗
                </button>
              </article>
            ))}
          </div>

          <p className="disclaimer centerNote">
            Instant test-mode activation enabled. Use code{" "}
            <strong style={{ color: "var(--gold)" }}>DISCIPLINE20</strong> at
            checkout for 20% off any tier.
          </p>

          <div
            style={{
              marginTop: 22,
              padding: "16px 20px",
              background: "#0f120f",
              border: "1px solid var(--line)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 14,
              flexWrap: "wrap",
            }}
          >
            <div>
              <div className="eyebrow">DIRECT SUPPORT &amp; M-PESA CONFIRMATION</div>
              <div style={{ fontSize: 13, color: "var(--ink)", marginTop: 4 }}>
                Need help, Pay After access, or M-Pesa confirmation (+254729270116)?
                Message the admin on site chat or directly on Telegram{" "}
                <a
                  href="https://t.me/surematches006"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: "var(--gold)", fontWeight: 700 }}
                >
                  @surematches006
                </a>
                .
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <a
                href="https://t.me/surematches006"
                target="_blank"
                rel="noopener noreferrer"
                className="login"
              >
                Telegram @surematches006 ↗
              </a>
              <Link href="/chat" className="goldbtn">
                Contact Admin Chat <span>↗</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <SiteFooter />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={(signedIn) => setUser(signedIn)}
      />

      <CheckoutModal
        planId={checkoutPlan}
        user={user}
        siteSettings={siteSettings}
        onClose={() => setCheckoutPlan(null)}
        onActivated={(updatedUser) => setUser(updatedUser)}
      />

      <AnalysisModal
        pick={selectedPick}
        user={user}
        oddsFormat={oddsFormat}
        onClose={() => setSelectedPick(null)}
        onOpenAuth={() => setAuthOpen(true)}
        onOpenCheckout={() => setCheckoutPlan("weekly")}
        onUserUpdated={setUser}
      />
    </main>
  );
}
