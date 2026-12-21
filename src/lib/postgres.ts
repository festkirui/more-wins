import {
  createPool as createVercelPool,
  type VercelPool,
  type VercelPoolClient,
} from "@vercel/postgres";
import { Pool as PgPool, type PoolClient as PgPoolClient, type QueryResultRow } from "pg";
import { INITIAL_EDITIONS, INITIAL_PAY_AFTER_MATCHES, INITIAL_USERS } from "./seed";

export interface DbClient {
  query<T extends object = Record<string, unknown>>(
    text: string,
    values?: unknown[]
  ): Promise<{ rows: T[] }>;
  release: () => void;
}

export interface DbPool {
  query<T extends object = Record<string, unknown>>(
    text: string,
    values?: unknown[]
  ): Promise<{ rows: T[] }>;
  connect(): Promise<DbClient>;
}

declare global {
  // eslint-disable-next-line no-var
  var __moreWinsDbPool: DbPool | undefined;
  // eslint-disable-next-line no-var
  var __moreWinsPgInitPromise: Promise<void> | undefined;
}

export function getPostgresConnectionString(): string | null {
  const url =
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL_NON_POOLING;

  return url && url.trim().length > 0 ? url.trim() : null;
}

export function assertPostgresConfiguredIfVercel(): void {
  if (process.env.VERCEL && !getPostgresConnectionString()) {
    throw new Error(
      "Vercel Postgres is not connected. Link a Postgres database in Vercel Storage or set POSTGRES_URL / DATABASE_URL in Environment Variables."
    );
  }
}

function isVercelPooledUrl(connectionString: string): boolean {
  return connectionString.includes("-pooler.");
}

function resolveSslConfig(connectionString: string): false | { rejectUnauthorized: boolean } {
  const lower = connectionString.toLowerCase();
  if (lower.includes("sslmode=disable")) {
    return false;
  }

  try {
    const parsed = new URL(connectionString);
    const host = parsed.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host === "::1") {
      return false;
    }
  } catch {
    // Fall through to TLS when connection string is non-standard
  }

  return { rejectUnauthorized: false };
}

export function getPool(): DbPool {
  if (globalThis.__moreWinsDbPool) {
    return globalThis.__moreWinsDbPool;
  }

  const connectionString = getPostgresConnectionString();
  if (!connectionString) {
    throw new Error("POSTGRES_URL or DATABASE_URL is not configured.");
  }

  // Use @vercel/postgres for Vercel Postgres / Neon pooled endpoints (-pooler.)
  // and fall back to node-postgres (pg) for direct/local TCP Postgres URLs.
  let pool: DbPool;
  if (isVercelPooledUrl(connectionString)) {
    const vercelPool: VercelPool = createVercelPool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
    pool = {
      query: <T extends QueryResultRow = QueryResultRow>(
        text: string,
        values?: unknown[]
      ) => vercelPool.query<T>(text, values),
      connect: async (): Promise<DbClient> => {
        const client: VercelPoolClient = await vercelPool.connect();
        return client;
      },
    };
  } else {
    const pgPool = new PgPool({
      connectionString,
      ssl: resolveSslConfig(connectionString),
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
    pool = {
      query: <T extends QueryResultRow = QueryResultRow>(
        text: string,
        values?: unknown[]
      ) => pgPool.query<T>(text, values),
      connect: async (): Promise<DbClient> => {
        const client: PgPoolClient = await pgPool.connect();
        return client;
      },
    };
  }

  globalThis.__moreWinsDbPool = pool;
  return pool;
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS editions (
    date TEXT PRIMARY KEY,
    day_label TEXT NOT NULL,
    date_short TEXT NOT NULL,
    edition_label TEXT NOT NULL,
    combined_target TEXT NOT NULL,
    analyst_note TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS picks (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_picks_edition_date_order ON picks (edition_date, pick_order)`,
  `CREATE TABLE IF NOT EXISTS users (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email))`,
  `CREATE TABLE IF NOT EXISTS tracked_bets (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_tracked_bets_user_created ON tracked_bets (user_id, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_tracked_bets_pick_id ON tracked_bets (pick_id)`,
  `CREATE TABLE IF NOT EXISTS invoices (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plan_id TEXT NOT NULL,
    plan_name TEXT NOT NULL,
    amount NUMERIC(10, 2) NOT NULL,
    promo_code TEXT,
    payment_method TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'paid',
    date TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_invoices_user_date ON invoices (user_id, date DESC)`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS pay_after_access BOOLEAN NOT NULL DEFAULT FALSE`,
  `CREATE TABLE IF NOT EXISTS pay_after_matches (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_pay_after_matches_date ON pay_after_matches (match_date DESC, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS pay_after_payments (
    id TEXT PRIMARY KEY,
    match_id TEXT NOT NULL REFERENCES pay_after_matches(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount NUMERIC(10, 2) NOT NULL,
    status TEXT NOT NULL DEFAULT 'paid',
    paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (match_id, user_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_pay_after_payments_user ON pay_after_payments (user_id, paid_at DESC)`,
  `CREATE TABLE IF NOT EXISTS admin_messages (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_admin_messages_created ON admin_messages (created_at DESC)`,
];

async function seedInitialData(client: DbClient): Promise<void> {
  // Serialize first-time schema seeding across parallel serverless cold starts
  await client.query("SELECT pg_advisory_xact_lock(8842026)");

  const [memberSeed, analystSeed] = INITIAL_USERS;
  if (memberSeed && analystSeed) {
    await client.query(
      `WITH restored AS (
         INSERT INTO app_settings (key, value)
         VALUES ('demo_credentials_restored', 'true')
         ON CONFLICT (key) DO NOTHING
         RETURNING key
       )
       UPDATE users
       SET password_hash = CASE LOWER(email)
         WHEN $3 THEN $1
         WHEN $4 THEN $2
       END
       FROM restored
       WHERE LOWER(email) IN ($3, $4)`,
      [
        memberSeed.passwordHash,
        analystSeed.passwordHash,
        memberSeed.email.toLowerCase(),
        analystSeed.email.toLowerCase(),
      ]
    );
  }

  const seededRes = await client.query<{ value: string }>(
    "SELECT value FROM app_settings WHERE key = 'seeded'"
  );
  if (seededRes.rows[0]?.value === "true") {
    return;
  }

  await client.query(
    `INSERT INTO app_settings (key, value)
     VALUES ('todayDate', $1), ('seeded', 'true')
     ON CONFLICT (key) DO NOTHING`,
    ["2026-12-17"]
  );

  for (const ed of INITIAL_EDITIONS) {
    await client.query(
      `INSERT INTO editions (date, day_label, date_short, edition_label, combined_target, analyst_note)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (date) DO NOTHING`,
      [
        ed.date,
        ed.dayLabel,
        ed.dateShort,
        ed.editionLabel,
        ed.combinedTarget,
        ed.analystNote,
      ]
    );

    for (const pick of ed.picks) {
      await client.query(
        `INSERT INTO picks (
           id, edition_date, pick_order, league, kickoff_time, home, away,
           symbol, away_symbol, market, odds, tag, outcome, final_score,
           confidence, bookmaker_odds, analysis
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16::jsonb, $17::jsonb)
         ON CONFLICT (id) DO NOTHING`,
        [
          pick.id,
          pick.editionDate,
          pick.order,
          pick.league,
          pick.time,
          pick.home,
          pick.away,
          pick.symbol,
          pick.awaySymbol,
          pick.market,
          pick.odds,
          pick.tag,
          pick.outcome,
          pick.finalScore ?? null,
          pick.confidence,
          JSON.stringify(pick.bookmakerOdds),
          JSON.stringify(pick.analysis),
        ]
      );
    }
  }

  for (const user of INITIAL_USERS) {
    await client.query(
      `INSERT INTO users (
         id, name, email, password_hash, role, tier, tier_expires_at,
         pay_after_access, odds_format, daily_alert_enabled, unit_size, daily_stake_limit,
         saved_pick_ids, created_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13::jsonb, $14)
       ON CONFLICT (id) DO NOTHING`,
      [
        user.id,
        user.name,
        user.email.toLowerCase(),
        user.passwordHash,
        user.role,
        user.tier,
        user.tierExpiresAt ?? null,
        user.payAfterAccess ?? false,
        user.oddsFormat,
        user.dailyAlertEnabled,
        user.unitSize,
        user.dailyStakeLimit,
        JSON.stringify(user.savedPickIds),
        user.createdAt,
      ]
    );

    for (const bet of user.trackedBets) {
      await client.query(
        `INSERT INTO tracked_bets (
           id, user_id, pick_id, match_label, league, market, odds, stake, outcome, created_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (id) DO NOTHING`,
        [
          bet.id,
          user.id,
          bet.pickId,
          bet.matchLabel,
          bet.league,
          bet.market,
          bet.odds,
          bet.stake,
          bet.outcome,
          bet.createdAt,
        ]
      );
    }

    for (const inv of user.invoices) {
      await client.query(
        `INSERT INTO invoices (
           id, user_id, plan_id, plan_name, amount, promo_code, payment_method, status, date
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (id) DO NOTHING`,
        [
          inv.id,
          user.id,
          inv.planId,
          inv.planName,
          inv.amount,
          inv.promoCode ?? null,
          inv.paymentMethod,
          inv.status,
          inv.date,
        ]
      );
    }
  }

  for (const match of INITIAL_PAY_AFTER_MATCHES) {
    await client.query(
      `INSERT INTO pay_after_matches (
         id, match_date, league, kickoff_time, home, away, market, odds, fee,
         confidence, analyst_note, outcome, final_score, created_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       ON CONFLICT (id) DO NOTHING`,
      [
        match.id,
        match.matchDate,
        match.league,
        match.time,
        match.home,
        match.away,
        match.market,
        match.odds,
        match.fee,
        match.confidence,
        match.analystNote,
        match.outcome,
        match.finalScore ?? null,
        match.createdAt,
      ]
    );
  }
}

export async function ensurePostgresReady(): Promise<void> {
  if (!globalThis.__moreWinsPgInitPromise) {
    globalThis.__moreWinsPgInitPromise = (async () => {
      const pool = getPool();
      const client = await pool.connect();
      try {
        for (const sql of SCHEMA_STATEMENTS) {
          await client.query(sql);
        }
        await client.query("BEGIN");
        try {
          await seedInitialData(client);
          await client.query("COMMIT");
        } catch (err) {
          await client.query("ROLLBACK");
          throw err;
        }
      } finally {
        client.release();
      }
    })().catch((err) => {
      globalThis.__moreWinsPgInitPromise = undefined;
      throw err;
    });
  }

  return globalThis.__moreWinsPgInitPromise;
}

export async function queryPg<T extends QueryResultRow>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  await ensurePostgresReady();
  const res = await getPool().query<T>(sql, params);
  return res.rows;
}

export async function withPgTransaction<T>(
  fn: (client: DbClient) => Promise<T>
): Promise<T> {
  await ensurePostgresReady();
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
