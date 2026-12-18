"use client";

import Link from "next/link";
import { useState } from "react";
import type { PublicUser } from "@/lib/types";

interface SiteHeaderProps {
  user: PublicUser | null;
  onOpenAuth: () => void;
}

export default function SiteHeader({ user, onOpenAuth }: SiteHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <div className="topline">
        <span>
          <i className="pulse" /> FOOTBALL INTELLIGENCE, EVERY DAY
        </span>
        <span className="topright">
          DISCIPLINE OVER LUCK <b>✦</b>
        </span>
      </div>
      <nav className="nav wrap">
        <Link className="brand" href="/#home" onClick={() => setMenuOpen(false)}>
          <span className="brandmark">MW</span>
          <span>
            MORE WINS
            <small>DAILY FOOTBALL INTELLIGENCE</small>
          </span>
        </Link>

        <button
          className="hamb"
          aria-label="Toggle navigation menu"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? "×" : "☰"}
        </button>

        <div className={`links ${menuOpen ? "show" : ""}`}>
          <Link href="/#picks" onClick={() => setMenuOpen(false)}>
            Predictions
          </Link>
          <Link href="/#performance" onClick={() => setMenuOpen(false)}>
            Performance
          </Link>
          <Link href="/#plans" onClick={() => setMenuOpen(false)}>
            Membership
          </Link>
          <Link href="/member" onClick={() => setMenuOpen(false)}>
            Member Portal
          </Link>
          <Link href="/pay-after" onClick={() => setMenuOpen(false)}>
            Pay After
          </Link>
          <Link href="/chat" onClick={() => setMenuOpen(false)}>
            Contact Admin
          </Link>
          {user?.role === "analyst" && (
            <Link href="/admin" onClick={() => setMenuOpen(false)}>
              Analyst Desk
            </Link>
          )}
          {user ? (
            <Link
              href="/member"
              className="memberChip"
              onClick={() => setMenuOpen(false)}
            >
              <span>{user.name.split(" ")[0]}</span>
              <b>{user.tier === "none" ? "FREE" : user.tier}</b>
            </Link>
          ) : (
            <button
              className="login"
              onClick={() => {
                setMenuOpen(false);
                onOpenAuth();
              }}
            >
              Member login ↗
            </button>
          )}
        </div>
      </nav>
    </>
  );
}
