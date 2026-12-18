-- More Wins PostgreSQL Schema (compatible with Vercel Postgres / Neon / Supabase / standard PostgreSQL)

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS editions (
  date TEXT PRIMARY KEY,
  day_label TEXT NOT NULL,
  date_short TEXT NOT NULL,
  edition_label TEXT NOT NULL,
  combined_target TEXT NOT NULL,
  analyst_note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS picks (
  id TEXT PRIMARY KEY,
  edition_date TEXT NOT NULL REFERENCES editions(date) ON DELETE CASCADE,
  pick_order SMALLINT NOT NULL,
  league TEXT NOT NULL,
  kickoff_time TEXT NOT NULL,
  home TEXT NOT NULL,
  away TEXT NOT NULL,
  symbol TEXT NOT NULL,
  away_symbol TEXT NOT NULL,
  market TEXT NOT NULL,
  odds NUMERIC(6, 2) NOT NULL,
  tag TEXT NOT NULL,
  outcome TEXT NOT NULL DEFAULT 'pending',
  final_score TEXT,
  confidence SMALLINT NOT NULL,
  bookmaker_odds JSONB NOT NULL DEFAULT '[]'::jsonb,
  analysis JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_picks_edition_date_order
  ON picks (edition_date, pick_order);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member',
  tier TEXT NOT NULL DEFAULT 'none',
  tier_expires_at TIMESTAMPTZ,
  pay_after_access BOOLEAN NOT NULL DEFAULT FALSE,
  odds_format TEXT NOT NULL DEFAULT 'decimal',
  daily_alert_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  unit_size INTEGER NOT NULL DEFAULT 20,
  daily_stake_limit INTEGER NOT NULL DEFAULT 100,
  saved_pick_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email_lower
  ON users (LOWER(email));

CREATE TABLE IF NOT EXISTS tracked_bets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pick_id TEXT NOT NULL,
  match_label TEXT NOT NULL,
  league TEXT NOT NULL,
  market TEXT NOT NULL,
  odds NUMERIC(6, 2) NOT NULL,
  stake NUMERIC(10, 2) NOT NULL,
  outcome TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tracked_bets_user_created
  ON tracked_bets (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_tracked_bets_pick_id
  ON tracked_bets (pick_id);

CREATE TABLE IF NOT EXISTS invoices (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL,
  plan_name TEXT NOT NULL,
  amount NUMERIC(10, 2) NOT NULL,
  promo_code TEXT,
  payment_method TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'paid',
  date TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoices_user_date
  ON invoices (user_id, date DESC);

CREATE TABLE IF NOT EXISTS pay_after_matches (
  id TEXT PRIMARY KEY,
  match_date TEXT NOT NULL,
  league TEXT NOT NULL,
  kickoff_time TEXT NOT NULL,
  home TEXT NOT NULL,
  away TEXT NOT NULL,
  market TEXT NOT NULL,
  odds NUMERIC(6, 2) NOT NULL,
  fee NUMERIC(10, 2) NOT NULL,
  confidence SMALLINT NOT NULL,
  analyst_note TEXT NOT NULL,
  outcome TEXT NOT NULL DEFAULT 'pending',
  final_score TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pay_after_matches_date
  ON pay_after_matches (match_date DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS pay_after_payments (
  id TEXT PRIMARY KEY,
  match_id TEXT NOT NULL REFERENCES pay_after_matches(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount NUMERIC(10, 2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'paid',
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (match_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_pay_after_payments_user
  ON pay_after_payments (user_id, paid_at DESC);

CREATE TABLE IF NOT EXISTS admin_messages (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  sender_name TEXT NOT NULL,
  sender_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'unread',
  admin_reply TEXT,
  replied_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_messages_created
  ON admin_messages (created_at DESC);
