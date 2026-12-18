"use client";

import { useState } from "react";
import type { MembershipTier, PublicUser, SiteSettings } from "@/lib/types";
import { DEFAULT_SITE_SETTINGS } from "@/lib/seed";

export type PaidTier = Exclude<MembershipTier, "none">;

const PLAN_DETAILS: Record<
  PaidTier,
  { name: string; price: number; period: string; perks: string[] }
> = {
  daily: {
    name: "Daily Pass",
    price: 5,
    period: "/ day",
    perks: [
      "Today's 3 selections unlocked",
      "Market & bookmaker odds breakdown",
      "Daily result updates",
    ],
  },
  weekly: {
    name: "Weekly Access",
    price: 20,
    period: "/ week",
    perks: [
      "Everything in Daily Pass",
      "7-day full member access",
      "Interactive performance history",
    ],
  },
  monthly: {
    name: "Monthly Access",
    price: 50,
    period: "/ month",
    perks: [
      "Everything in Weekly Access",
      "30-day member access",
      "Full historical results archive",
    ],
  },
};

interface CheckoutModalProps {
  planId: PaidTier | null;
  user: PublicUser | null;
  siteSettings?: SiteSettings;
  onClose: () => void;
  onActivated: (user: PublicUser) => void;
}

export default function CheckoutModal({
  planId,
  user,
  siteSettings = DEFAULT_SITE_SETTINGS,
  onClose,
  onActivated,
}: CheckoutModalProps) {
  const [selectedPlan, setSelectedPlan] = useState<PaidTier>(planId ?? "weekly");
  const [paymentType, setPaymentType] = useState<"mpesa" | "binance" | "card">("mpesa");
  const [mpesaRef, setMpesaRef] = useState("");
  const [binanceRef, setBinanceRef] = useState("");
  const [promoCode, setPromoCode] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [cardLast4, setCardLast4] = useState("4242");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!planId) return null;

  const activePlanId = selectedPlan || planId;
  const basePlan = PLAN_DETAILS[activePlanId];
  const dynamicPrice =
    activePlanId === "daily"
      ? siteSettings.dailyPrice
      : activePlanId === "weekly"
        ? siteSettings.weeklyPrice
        : siteSettings.monthlyPrice;
  const plan = { ...basePlan, price: dynamicPrice };
  const discountApplied = promoCode.trim().toUpperCase() === "DISCIPLINE20";
  const finalTotal = discountApplied
    ? (plan.price * 0.8).toFixed(2)
    : plan.price.toFixed(2);

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: activePlanId,
          promoCode: promoCode.trim(),
          paymentMethod:
            paymentType === "mpesa"
              ? `M-Pesa Safaricom (${siteSettings.mpesaNumber})${mpesaRef.trim() ? ` · ${mpesaRef.trim()}` : ""}`
              : paymentType === "binance"
                ? `Crypto Binance Transfer (ID: ${siteSettings.binanceId})${binanceRef.trim() ? ` · ${binanceRef.trim()}` : ""}`
                : `Card •••• ${cardLast4.slice(-4) || "4242"}`,
          guestName: user ? undefined : guestName,
          guestEmail: user ? undefined : guestEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Checkout failed.");
        return;
      }
      onActivated(data.user);
      onClose();
    } catch {
      setError("Network error completing activation.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modalShade" onClick={onClose}>
      <div className="modal modalWide" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label="Close checkout">
          ×
        </button>
        <div className="brandmark">MW</div>
        <div className="eyebrow">MEMBERSHIP CHECKOUT</div>
        <h2>Activate {plan.name}</h2>
        <p>
          Instant sandbox checkout — unlocks full match analysis, bookmaker odds
          comparison, and archive records immediately. Try promo code{" "}
          <strong style={{ color: "var(--gold)" }}>DISCIPLINE20</strong> for 20%
          off.
        </p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: 10,
            marginTop: 16,
          }}
        >
          {(["daily", "weekly", "monthly"] as PaidTier[]).map((pid) => {
            const p = PLAN_DETAILS[pid];
            const isSelected = activePlanId === pid;
            return (
              <button
                key={pid}
                type="button"
                onClick={() => setSelectedPlan(pid)}
                style={{
                  textAlign: "left",
                  padding: "12px 14px",
                  background: isSelected ? "#1e231c" : "#0e110f",
                  border: isSelected ? "1px solid var(--gold)" : "1px solid var(--line)",
                  color: "var(--text)",
                }}
              >
                <div
                  style={{
                    fontSize: 8,
                    letterSpacing: 1.3,
                    color: isSelected ? "var(--gold)" : "var(--muted)",
                  }}
                >
                  {p.name.toUpperCase()}
                </div>
                <div style={{ font: "700 20px Manrope, sans-serif", marginTop: 4 }}>
                  ${p.price}
                  <span style={{ fontSize: 10, color: "var(--muted)" }}>
                    {p.period}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleCheckout} style={{ marginTop: 18 }}>
          {!user ? (
            <div className="formRow">
              <div className="field">
                <label>Your Name</label>
                <input
                  className="input"
                  type="text"
                  placeholder="Jordan Cole"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label>Email Address</label>
                <input
                  className="input"
                  type="email"
                  placeholder="jordan@example.com"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  required
                />
              </div>
            </div>
          ) : (
            <div className="successBox">
              Activating for signed-in member: <strong>{user.name}</strong> (
              {user.email})
            </div>
          )}

          <div className="field" style={{ marginTop: 14 }}>
            <label>Payment Method</label>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
              <button
                type="button"
                onClick={() => setPaymentType("mpesa")}
                style={{
                  padding: "10px 12px",
                  textAlign: "left",
                  border:
                    paymentType === "mpesa"
                      ? "1px solid var(--gold)"
                      : "1px solid var(--line)",
                  background:
                    paymentType === "mpesa"
                      ? "rgba(214, 173, 97, 0.1)"
                      : "#0f120f",
                  color: "var(--ink)",
                  cursor: "pointer",
                  fontSize: 12,
                }}
              >
                <div style={{ fontWeight: 700, color: "var(--gold)" }}>
                  M-Pesa Safaricom
                </div>
                <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>
                  +254729270116
                </div>
              </button>
              <button
                type="button"
                onClick={() => setPaymentType("binance")}
                style={{
                  padding: "10px 12px",
                  textAlign: "left",
                  border:
                    paymentType === "binance"
                      ? "1px solid var(--gold)"
                      : "1px solid var(--line)",
                  background:
                    paymentType === "binance"
                      ? "rgba(214, 173, 97, 0.1)"
                      : "#0f120f",
                  color: "var(--ink)",
                  cursor: "pointer",
                  fontSize: 12,
                }}
              >
                <div style={{ fontWeight: 700, color: "var(--gold)" }}>
                  Crypto (Binance)
                </div>
                <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>
                  ID: 94780808
                </div>
              </button>
              <button
                type="button"
                onClick={() => setPaymentType("card")}
                style={{
                  padding: "10px 12px",
                  textAlign: "left",
                  border:
                    paymentType === "card"
                      ? "1px solid var(--gold)"
                      : "1px solid var(--line)",
                  background:
                    paymentType === "card"
                      ? "rgba(214, 173, 97, 0.1)"
                      : "#0f120f",
                  color: "var(--ink)",
                  cursor: "pointer",
                  fontSize: 12,
                }}
              >
                <div style={{ fontWeight: 700 }}>Card (Test Mode)</div>
                <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>
                  Visa / Mastercard
                </div>
              </button>
            </div>
          </div>

          {paymentType === "mpesa" ? (
            <>
              <div
                style={{
                  marginTop: 12,
                  padding: "12px 14px",
                  background: "rgba(214, 173, 97, 0.08)",
                  border: "1px solid rgba(214, 173, 97, 0.45)",
                  fontSize: 12,
                  lineHeight: 1.6,
                }}
              >
                <div style={{ fontWeight: 700, color: "var(--gold)" }}>
                  ⚠ Caution: Wait for Confirmation After Payment
                </div>
                <div style={{ color: "#d5d9d1", marginTop: 4 }}>
                  Send <strong>${finalTotal}</strong> via{" "}
                  <strong>M-Pesa Safaricom</strong> to{" "}
                  <strong style={{ color: "var(--gold)" }}>+254729270116</strong>.
                  Please wait for payment confirmation after sending your M-Pesa
                  transfer before assuming final verification. Direct admin contact on
                  Telegram:{" "}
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
              <div className="formRow">
                <div className="field">
                  <label>M-Pesa Phone / Transaction Code (Optional)</label>
                  <input
                    className="input"
                    type="text"
                    placeholder="e.g. +2547... or QK84..."
                    value={mpesaRef}
                    onChange={(e) => setMpesaRef(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Promo Code (Optional)</label>
                  <input
                    className="input"
                    type="text"
                    placeholder="DISCIPLINE20"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value)}
                  />
                </div>
              </div>
            </>
          ) : paymentType === "binance" ? (
            <>
              <div
                style={{
                  marginTop: 12,
                  padding: "12px 14px",
                  background: "rgba(214, 173, 97, 0.08)",
                  border: "1px solid rgba(214, 173, 97, 0.45)",
                  fontSize: 12,
                  lineHeight: 1.6,
                }}
              >
                <div style={{ fontWeight: 700, color: "var(--gold)" }}>
                  ⚠ Caution: Wait for Confirmation After Payment
                </div>
                <div style={{ color: "#d5d9d1", marginTop: 4 }}>
                  Send <strong>${finalTotal}</strong> via{" "}
                  <strong>Binance Transfer</strong> to Binance ID:{" "}
                  <strong style={{ color: "var(--gold)" }}>94780808</strong>.
                  Please wait for payment confirmation after sending your crypto
                  transfer before assuming final verification. Direct admin contact on
                  Telegram:{" "}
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
              <div className="formRow">
                <div className="field">
                  <label>Binance Order / Sender ID (Optional)</label>
                  <input
                    className="input"
                    type="text"
                    placeholder="e.g. Binance Order ID or TxID"
                    value={binanceRef}
                    onChange={(e) => setBinanceRef(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Promo Code (Optional)</label>
                  <input
                    className="input"
                    type="text"
                    placeholder="DISCIPLINE20"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value)}
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="formRow">
              <div className="field">
                <label>Card Number (Test Mode)</label>
                <input
                  className="input"
                  type="text"
                  defaultValue="4242 •••• •••• 4242"
                  onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, "") || "4242")}
                  required
                />
              </div>
              <div className="field">
                <label>Promo Code (Optional)</label>
                <input
                  className="input"
                  type="text"
                  placeholder="DISCIPLINE20"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                />
              </div>
            </div>
          )}

          <div
            style={{
              marginTop: 18,
              padding: "14px 16px",
              background: "#101411",
              border: "1px solid var(--line)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div>
              <div style={{ fontSize: 11, color: "#c9cdc5" }}>
                {plan.name} {discountApplied ? "(20% promo applied)" : ""}
              </div>
              <div style={{ fontSize: 10, color: "var(--muted)", marginTop: 3 }}>
                {plan.perks.join(" · ")}
              </div>
            </div>
            <div style={{ font: "800 24px Manrope, sans-serif", color: "var(--gold)" }}>
              ${finalTotal}
            </div>
          </div>

          {error && <div className="errorBox">{error}</div>}

          <button
            type="submit"
            className="goldbtn"
            style={{ width: "100%", justifyContent: "space-between", marginTop: 16 }}
            disabled={loading}
          >
            <span>
              {loading
                ? "Activating membership..."
                : `Confirm & unlock ${plan.name} ($${finalTotal})`}
            </span>
            <span>↗</span>
          </button>
        </form>
      </div>
    </div>
  );
}
