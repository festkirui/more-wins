"use client";

import { useState } from "react";
import type { PublicUser } from "@/lib/types";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (user: PublicUser) => void;
}

export default function AuthModal({ open, onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login" ? { email, password } : { name, email, password };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Authentication failed.");
        return;
      }
      onSuccess(data.user);
      onClose();
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(demoRole: "member" | "analyst") {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Demo login failed.");
        return;
      }
      onSuccess(data.user);
      onClose();
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modalShade" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label="Close modal">
          ×
        </button>
        <div className="brandmark">MW</div>
        <div className="eyebrow">MORE WINS MEMBERS</div>
        <h2>{mode === "login" ? "Member access" : "Create account"}</h2>
        <p>
          {mode === "login"
            ? "Sign in to unlock full match breakdowns, bookmaker odds comparisons, and your personal bet tracker."
            : "Register your More Wins account to subscribe, save selections, and track personal units."}
        </p>

        <div className="tabs" style={{ marginTop: 14, borderBottom: "1px solid var(--line)" }}>
          <button
            type="button"
            className={mode === "login" ? "active" : ""}
            onClick={() => {
              setMode("login");
              setError("");
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            className={mode === "register" ? "active" : ""}
            onClick={() => {
              setMode("register");
              setError("");
            }}
          >
            Create account
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {mode === "register" && (
            <div className="field">
              <label>Full Name</label>
              <input
                className="input"
                type="text"
                placeholder="Alex Morgan"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          )}
          <div className="field">
            <label>Email Address</label>
            <input
              className="input"
              type="email"
              placeholder="member@morewins.io"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label>Password</label>
            <input
              className="input"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>

          {error && <div className="errorBox">{error}</div>}

          <button
            type="submit"
            className="goldbtn"
            style={{ width: "100%", justifyContent: "space-between", marginTop: 18 }}
            disabled={loading}
          >
            <span>
              {loading
                ? "Please wait..."
                : mode === "login"
                ? "Sign in to account"
                : "Create member account"}
            </span>
            <span>↗</span>
          </button>
        </form>

        <div
          style={{
            marginTop: 20,
            paddingTop: 16,
            borderTop: "1px solid var(--line)",
          }}
        >
          <div className="eyebrow" style={{ marginBottom: 10 }}>
            INSTANT DEMO ACCESS
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <button
              type="button"
              className="ghostBtn"
              disabled={loading}
              onClick={() => handleDemoLogin("member")}
            >
              Demo Member (Weekly)
            </button>
            <button
              type="button"
              className="ghostBtn"
              disabled={loading}
              onClick={() => handleDemoLogin("analyst")}
            >
              Demo Analyst (Admin)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
