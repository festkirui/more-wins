import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import {
  assertPostgresConfiguredIfVercel,
  ensurePostgresReady,
  getPool,
  getPostgresConnectionString,
  queryPg,
  withPgTransaction,
  type DbClient,
} from "./postgres";
import {
  createInitialDatabase,
  DEFAULT_SITE_SETTINGS,
  hashPassword,
} from "./seed";
import type {
  AdminChatMessage,
  AdminUserDetail,
  AppDatabase,
  BookmakerQuote,
  DailyEdition,
  InvoiceRecord,
  MatchAnalysis,
  MatchPick,
  MemberUser,
  MembershipTier,
  OddsFormat,
  PayAfterMatch,
  PayAfterPayment,
  PayAfterUserSummary,
  PickOutcome,
  PublicUser,
  SiteSettings,
  TrackedBet,
} from "./types";
import { computeCombinedOdds } from "./utils";

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_PATH = path.join(DATA_DIR, "morewins-db.json");

let jsonWriteQueue: Promise<unknown> = Promise.resolve();

export function isUsingPostgres(): boolean {
  assertPostgresConfiguredIfVercel();
  return getPostgresConnectionString() !== null;
}

export function sanitizeUser(user: MemberUser): PublicUser {
  const { passwordHash: _removed, ...rest } = user;
  return {
    ...rest,
    payAfterAccess: Boolean(rest.payAfterAccess),
  };
}

export function sortEditionsDesc(editions: DailyEdition[]): DailyEdition[] {
  return [...editions].sort((a, b) => b.date.localeCompare(a.date));
}

// ---------- Local JSON fallback (local dev only when no Postgres URL is set) ----------

async function readLocalDatabase(): Promise<AppDatabase> {
  try {
    const raw = await fs.readFile(DB_PATH, "utf-8");
    const parsed = JSON.parse(raw) as AppDatabase;
    if (!parsed.editions || !parsed.users) {
      throw new Error("Invalid DB shape");
    }
    parsed.payAfterMatches = Array.isArray(parsed.payAfterMatches)
      ? parsed.payAfterMatches
      : [];
    parsed.payAfterPayments = Array.isArray(parsed.payAfterPayments)
      ? parsed.payAfterPayments
      : [];
    parsed.adminMessages = Array.isArray(parsed.adminMessages)
      ? parsed.adminMessages
      : [];
    parsed.siteSettings = {
      ...DEFAULT_SITE_SETTINGS,
      ...(parsed.siteSettings ?? {}),
    };
    parsed.users = parsed.users.map((u) => ({
      ...u,
      payAfterAccess: Boolean(u.payAfterAccess),
    }));
    return parsed;
  } catch {
    const initial = createInitialDatabase();
    await writeLocalDatabase(initial);
    return initial;
  }
}

async function writeLocalDatabase(db: AppDatabase): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DB_PATH, JSON.stringify(db, null, 2), "utf-8");
}

async function mutateLocalDatabase<T>(
  mutator: (db: AppDatabase) => Promise<T> | T
): Promise<T> {
  const run = jsonWriteQueue.then(async () => {
    const db = await readLocalDatabase();
    const result = await mutator(db);
    await writeLocalDatabase(db);
    return result;
  });
  jsonWriteQueue = run.catch(() => undefined);
  return run;
}

// ---------- PostgreSQL row types & mappers ----------

interface EditionRow {
  date: string;
  day_label: string;
  date_short: string;
  edition_label: string;
  combined_target: string;
  analyst_note: string;
}

interface PickRow {
  id: string;
  edition_date: string;
  pick_order: number;
  league: string;
  kickoff_time: string;
  home: string;
  away: string;
  symbol: string;
  away_symbol: string;
  market: string;
  odds: string | number;
  tag: string;
  outcome: PickOutcome;
  final_score: string | null;
  confidence: number;
  bookmaker_odds: BookmakerQuote[];
  analysis: MatchAnalysis;
}

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: "member" | "analyst";
  tier: MembershipTier;
  tier_expires_at: Date | string | null;
  pay_after_access: boolean;
  odds_format: OddsFormat;
  daily_alert_enabled: boolean;
  unit_size: number;
  daily_stake_limit: number;
  saved_pick_ids: string[];
  created_at: Date | string;
}

interface TrackedBetRow {
  id: string;
  user_id: string;
  pick_id: string;
  match_label: string;
  league: string;
  market: string;
  odds: string | number;
  stake: string | number;
  outcome: PickOutcome;
  created_at: Date | string;
}

interface InvoiceRow {
  id: string;
  user_id: string;
  plan_id: Exclude<MembershipTier, "none">;
  plan_name: string;
  amount: string | number;
  promo_code: string | null;
  payment_method: string;
  status: "paid";
  date: Date | string;
}

function toIsoString(val: Date | string): string {
  return val instanceof Date ? val.toISOString() : String(val);
}

function mapPickRow(row: PickRow): MatchPick {
  return {
    id: row.id,
    editionDate: row.edition_date,
    order: Number(row.pick_order) as 1 | 2 | 3,
    league: row.league,
    time: row.kickoff_time,
    home: row.home,
    away: row.away,
    symbol: row.symbol,
    awaySymbol: row.away_symbol,
    market: row.market,
    odds: Number(row.odds),
    tag: row.tag,
    outcome: row.outcome,
    finalScore: row.final_score ?? undefined,
    confidence: Number(row.confidence),
    bookmakerOdds: Array.isArray(row.bookmaker_odds) ? row.bookmaker_odds : [],
    analysis: row.analysis,
  };
}

function mapUserRows(
  userRow: UserRow,
  betRows: TrackedBetRow[],
  invoiceRows: InvoiceRow[]
): PublicUser {
  const trackedBets: TrackedBet[] = betRows.map((b) => ({
    id: b.id,
    pickId: b.pick_id,
    matchLabel: b.match_label,
    league: b.league,
    market: b.market,
    odds: Number(b.odds),
    stake: Number(b.stake),
    outcome: b.outcome,
    createdAt: toIsoString(b.created_at),
  }));

  const invoices: InvoiceRecord[] = invoiceRows.map((inv) => ({
    id: inv.id,
    planId: inv.plan_id,
    planName: inv.plan_name,
    amount: Number(inv.amount),
    promoCode: inv.promo_code ?? undefined,
    paymentMethod: inv.payment_method,
    status: inv.status,
    date: toIsoString(inv.date),
  }));

  return {
    id: userRow.id,
    name: userRow.name,
    email: userRow.email,
    role: userRow.role,
    tier: userRow.tier,
    tierExpiresAt: userRow.tier_expires_at
      ? toIsoString(userRow.tier_expires_at)
      : undefined,
    payAfterAccess: Boolean(userRow.pay_after_access),
    oddsFormat: userRow.odds_format,
    dailyAlertEnabled: Boolean(userRow.daily_alert_enabled),
    unitSize: Number(userRow.unit_size),
    dailyStakeLimit: Number(userRow.daily_stake_limit),
    savedPickIds: Array.isArray(userRow.saved_pick_ids) ? userRow.saved_pick_ids : [],
    trackedBets,
    invoices,
    createdAt: toIsoString(userRow.created_at),
  };
}

async function loadPgEditions(client?: DbClient): Promise<DailyEdition[]> {
  const runQuery = async <T extends object>(
    sql: string,
    params: unknown[] = []
  ) => {
    if (client) {
      const res = await client.query<T>(sql, params);
      return res.rows;
    }
    return queryPg<T>(sql, params);
  };

  const editionRows = await runQuery<EditionRow>(
    `SELECT date, day_label, date_short, edition_label, combined_target, analyst_note
     FROM editions
     ORDER BY date DESC`
  );
  const pickRows = await runQuery<PickRow>(
    `SELECT id, edition_date, pick_order, league, kickoff_time, home, away,
            symbol, away_symbol, market, odds, tag, outcome, final_score,
            confidence, bookmaker_odds, analysis
     FROM picks
     ORDER BY edition_date DESC, pick_order ASC`
  );

  const picksByEdition = new Map<string, MatchPick[]>();
  for (const row of pickRows) {
    const list = picksByEdition.get(row.edition_date) ?? [];
    list.push(mapPickRow(row));
    picksByEdition.set(row.edition_date, list);
  }

  return editionRows.map((ed) => ({
    date: ed.date,
    dayLabel: ed.day_label,
    dateShort: ed.date_short,
    editionLabel: ed.edition_label,
    combinedTarget: ed.combined_target,
    analystNote: ed.analyst_note,
    picks: picksByEdition.get(ed.date) ?? [],
  }));
}

async function loadPgUserById(
  userId: string,
  client?: DbClient
): Promise<PublicUser | null> {
  const runQuery = async <T extends object>(
    sql: string,
    params: unknown[] = []
  ) => {
    if (client) {
      const res = await client.query<T>(sql, params);
      return res.rows;
    }
    return queryPg<T>(sql, params);
  };

  const userRows = await runQuery<UserRow>(
    `SELECT id, name, email, role, tier, tier_expires_at, pay_after_access, odds_format,
            daily_alert_enabled, unit_size, daily_stake_limit, saved_pick_ids, created_at
     FROM users
     WHERE id = $1`,
    [userId]
  );

  const userRow = userRows[0];
  if (!userRow) return null;

  const [betRows, invoiceRows] = await Promise.all([
    runQuery<TrackedBetRow>(
      `SELECT id, user_id, pick_id, match_label, league, market, odds, stake, outcome, created_at
       FROM tracked_bets
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId]
    ),
    runQuery<InvoiceRow>(
      `SELECT id, user_id, plan_id, plan_name, amount, promo_code, payment_method, status, date
       FROM invoices
       WHERE user_id = $1
       ORDER BY date DESC`,
      [userId]
    ),
  ]);

  return mapUserRows(userRow, betRows, invoiceRows);
}

// ---------- Public Repository API ----------

export async function getCatalogSnapshot(): Promise<{
  todayDate: string;
  editions: DailyEdition[];
}> {
  if (!isUsingPostgres()) {
    const db = await readLocalDatabase();
    return {
      todayDate: db.todayDate,
      editions: sortEditionsDesc(db.editions),
    };
  }

  const [settingsRows, editions] = await Promise.all([
    queryPg<{ value: string }>(
      "SELECT value FROM app_settings WHERE key = 'todayDate'"
    ),
    loadPgEditions(),
  ]);

  const todayDate = settingsRows[0]?.value ?? editions[0]?.date ?? "2026-12-17";
  return { todayDate, editions };
}

export async function getUserById(userId: string): Promise<PublicUser | null> {
  if (!isUsingPostgres()) {
    const db = await readLocalDatabase();
    const user = db.users.find((u) => u.id === userId);
    return user ? sanitizeUser(user) : null;
  }

  return loadPgUserById(userId);
}

export async function authenticateUser(params: {
  email?: string;
  password?: string;
  demoRole?: "member" | "analyst";
}): Promise<PublicUser | null> {
  if (!isUsingPostgres()) {
    const db = await readLocalDatabase();
    let user: MemberUser | undefined;
    if (params.demoRole) {
      const targetEmail =
        params.demoRole === "analyst" ? "analyst@morewins.io" : "member@morewins.io";
      user = db.users.find((u) => u.email === targetEmail);
    } else {
      const email = (params.email ?? "").trim().toLowerCase();
      const hashed = hashPassword(params.password ?? "");
      user = db.users.find(
        (u) => u.email.toLowerCase() === email && u.passwordHash === hashed
      );
    }
    return user ? sanitizeUser(user) : null;
  }

  let matchedRows: { id: string }[];
  if (params.demoRole) {
    const targetEmail =
      params.demoRole === "analyst" ? "analyst@morewins.io" : "member@morewins.io";
    matchedRows = await queryPg<{ id: string }>(
      "SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1",
      [targetEmail]
    );
  } else {
    const email = (params.email ?? "").trim().toLowerCase();
    const hashed = hashPassword(params.password ?? "");
    matchedRows = await queryPg<{ id: string }>(
      "SELECT id FROM users WHERE LOWER(email) = $1 AND password_hash = $2 LIMIT 1",
      [email, hashed]
    );
  }

  const userId = matchedRows[0]?.id;
  if (!userId) return null;
  return loadPgUserById(userId);
}

export async function registerUser(params: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: PublicUser } | { error: string }> {
  const name = params.name.trim();
  const email = params.email.trim().toLowerCase();
  const newId = `usr-${crypto.randomUUID().slice(0, 8)}`;
  const passwordHash = hashPassword(params.password);
  const createdAt = new Date().toISOString();

  if (!isUsingPostgres()) {
    return mutateLocalDatabase((db) => {
      if (db.users.some((u) => u.email.toLowerCase() === email)) {
        return { error: "An account with this email already exists." } as const;
      }
      const newUser: MemberUser = {
        id: newId,
        name,
        email,
        passwordHash,
        role: "member",
        tier: "none",
        payAfterAccess: false,
        oddsFormat: "decimal",
        dailyAlertEnabled: true,
        unitSize: 20,
        dailyStakeLimit: 100,
        savedPickIds: [],
        trackedBets: [],
        invoices: [],
        createdAt,
      };
      db.users.push(newUser);
      return { user: sanitizeUser(newUser) } as const;
    });
  }

  return withPgTransaction(async (client) => {
    const existing = await client.query<{ id: string }>(
      "SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1",
      [email]
    );
    if (existing.rows.length > 0) {
      return { error: "An account with this email already exists." } as const;
    }

    await client.query(
      `INSERT INTO users (
         id, name, email, password_hash, role, tier, odds_format,
         daily_alert_enabled, unit_size, daily_stake_limit, saved_pick_ids, created_at
       )
       VALUES ($1, $2, $3, $4, 'member', 'none', 'decimal', TRUE, 20, 100, '[]'::jsonb, $5)`,
      [newId, name, email, passwordHash, createdAt]
    );

    const user = await loadPgUserById(newId, client);
    if (!user) {
      throw new Error("Failed to load created user.");
    }
    return { user } as const;
  });
}

export async function updateUserProfile(
  userId: string,
  patch: {
    name?: string;
    oddsFormat?: OddsFormat;
    dailyAlertEnabled?: boolean;
    unitSize?: number;
    dailyStakeLimit?: number;
    toggleSavePickId?: string;
  }
): Promise<PublicUser | null> {
  if (!isUsingPostgres()) {
    return mutateLocalDatabase((db) => {
      const user = db.users.find((u) => u.id === userId);
      if (!user) return null;

      if (patch.name && patch.name.trim()) {
        user.name = patch.name.trim();
      }
      if (
        patch.oddsFormat &&
        ["decimal", "fractional", "american"].includes(patch.oddsFormat)
      ) {
        user.oddsFormat = patch.oddsFormat;
      }
      if (typeof patch.dailyAlertEnabled === "boolean") {
        user.dailyAlertEnabled = patch.dailyAlertEnabled;
      }
      if (typeof patch.unitSize === "number" && patch.unitSize >= 1) {
        user.unitSize = Math.round(patch.unitSize);
      }
      if (typeof patch.dailyStakeLimit === "number" && patch.dailyStakeLimit >= 5) {
        user.dailyStakeLimit = Math.round(patch.dailyStakeLimit);
      }
      if (patch.toggleSavePickId) {
        const idx = user.savedPickIds.indexOf(patch.toggleSavePickId);
        if (idx >= 0) {
          user.savedPickIds.splice(idx, 1);
        } else {
          user.savedPickIds.push(patch.toggleSavePickId);
        }
      }

      return sanitizeUser(user);
    });
  }

  return withPgTransaction(async (client) => {
    const res = await client.query<{
      name: string;
      odds_format: OddsFormat;
      daily_alert_enabled: boolean;
      unit_size: number;
      daily_stake_limit: number;
      saved_pick_ids: string[];
    }>(
      `SELECT name, odds_format, daily_alert_enabled, unit_size, daily_stake_limit, saved_pick_ids
       FROM users
       WHERE id = $1
       FOR UPDATE`,
      [userId]
    );

    const current = res.rows[0];
    if (!current) return null;

    const nextName = patch.name?.trim() ? patch.name.trim() : current.name;
    const nextOddsFormat =
      patch.oddsFormat && ["decimal", "fractional", "american"].includes(patch.oddsFormat)
        ? patch.oddsFormat
        : current.odds_format;
    const nextDailyAlert =
      typeof patch.dailyAlertEnabled === "boolean"
        ? patch.dailyAlertEnabled
        : current.daily_alert_enabled;
    const nextUnitSize =
      typeof patch.unitSize === "number" && patch.unitSize >= 1
        ? Math.round(patch.unitSize)
        : current.unit_size;
    const nextDailyLimit =
      typeof patch.dailyStakeLimit === "number" && patch.dailyStakeLimit >= 5
        ? Math.round(patch.dailyStakeLimit)
        : current.daily_stake_limit;

    const savedIds = Array.isArray(current.saved_pick_ids)
      ? [...current.saved_pick_ids]
      : [];
    if (patch.toggleSavePickId) {
      const idx = savedIds.indexOf(patch.toggleSavePickId);
      if (idx >= 0) {
        savedIds.splice(idx, 1);
      } else {
        savedIds.push(patch.toggleSavePickId);
      }
    }

    await client.query(
      `UPDATE users
       SET name = $2,
           odds_format = $3,
           daily_alert_enabled = $4,
           unit_size = $5,
           daily_stake_limit = $6,
           saved_pick_ids = $7::jsonb
       WHERE id = $1`,
      [
        userId,
        nextName,
        nextOddsFormat,
        nextDailyAlert,
        nextUnitSize,
        nextDailyLimit,
        JSON.stringify(savedIds),
      ]
    );

    return loadPgUserById(userId, client);
  });
}

export async function checkoutMembership(params: {
  sessionUserId?: string;
  planId: Exclude<MembershipTier, "none">;
  planName: string;
  amount: number;
  days: number;
  promoCode?: string;
  paymentMethod: string;
  guestName?: string;
  guestEmail?: string;
  guestPassword?: string;
}): Promise<{ user: PublicUser } | { error: string }> {
  const expiry = new Date();
  expiry.setDate(expiry.getDate() + params.days);
  const expiryIso = expiry.toISOString();
  const invoiceDate = new Date().toISOString();
  const invoiceId = `INV-2026-${Math.floor(1000 + Math.random() * 9000)}`;

  if (!isUsingPostgres()) {
    return mutateLocalDatabase((db) => {
      let targetUser: MemberUser | undefined;
      if (params.sessionUserId) {
        targetUser = db.users.find((u) => u.id === params.sessionUserId);
      } else {
        const email = (params.guestEmail ?? "").trim().toLowerCase();
        const name = (params.guestName ?? "").trim();
        const password = params.guestPassword ?? "member2026";
        if (!email || !name) {
          return { error: "Please enter your name and email to activate access." } as const;
        }
        targetUser = db.users.find((u) => u.email.toLowerCase() === email);
        if (!targetUser) {
          targetUser = {
            id: `usr-${crypto.randomUUID().slice(0, 8)}`,
            name,
            email,
            passwordHash: hashPassword(password),
            role: "member",
            tier: "none",
            payAfterAccess: false,
            oddsFormat: "decimal",
            dailyAlertEnabled: true,
            unitSize: 20,
            dailyStakeLimit: 100,
            savedPickIds: [],
            trackedBets: [],
            invoices: [],
            createdAt: invoiceDate,
          };
          db.users.push(targetUser);
        }
      }

      if (!targetUser) {
        return { error: "Account not found." } as const;
      }

      targetUser.tier = params.planId;
      targetUser.tierExpiresAt = expiryIso;
      targetUser.invoices.unshift({
        id: invoiceId,
        planId: params.planId,
        planName: params.planName,
        amount: params.amount,
        promoCode: params.promoCode,
        paymentMethod: params.paymentMethod,
        status: "paid",
        date: invoiceDate,
      });

      return { user: sanitizeUser(targetUser) } as const;
    });
  }

  return withPgTransaction(async (client) => {
    let targetUserId: string | undefined;

    if (params.sessionUserId) {
      const existing = await client.query<{ id: string }>(
        "SELECT id FROM users WHERE id = $1 FOR UPDATE",
        [params.sessionUserId]
      );
      targetUserId = existing.rows[0]?.id;
    } else {
      const email = (params.guestEmail ?? "").trim().toLowerCase();
      const name = (params.guestName ?? "").trim();
      const password = params.guestPassword ?? "member2026";
      if (!email || !name) {
        return { error: "Please enter your name and email to activate access." } as const;
      }

      const existing = await client.query<{ id: string }>(
        "SELECT id FROM users WHERE LOWER(email) = $1 FOR UPDATE",
        [email]
      );
      if (existing.rows[0]) {
        targetUserId = existing.rows[0].id;
      } else {
        targetUserId = `usr-${crypto.randomUUID().slice(0, 8)}`;
        await client.query(
          `INSERT INTO users (
             id, name, email, password_hash, role, tier, odds_format,
             daily_alert_enabled, unit_size, daily_stake_limit, saved_pick_ids, created_at
           )
           VALUES ($1, $2, $3, $4, 'member', 'none', 'decimal', TRUE, 20, 100, '[]'::jsonb, $5)`,
          [targetUserId, name, email, hashPassword(password), invoiceDate]
        );
      }
    }

    if (!targetUserId) {
      return { error: "Account not found." } as const;
    }

    await client.query(
      "UPDATE users SET tier = $2, tier_expires_at = $3 WHERE id = $1",
      [targetUserId, params.planId, expiryIso]
    );

    await client.query(
      `INSERT INTO invoices (
         id, user_id, plan_id, plan_name, amount, promo_code, payment_method, status, date
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'paid', $8)`,
      [
        invoiceId,
        targetUserId,
        params.planId,
        params.planName,
        params.amount,
        params.promoCode ?? null,
        params.paymentMethod,
        invoiceDate,
      ]
    );

    const user = await loadPgUserById(targetUserId, client);
    if (!user) {
      return { error: "Account not found." } as const;
    }
    return { user } as const;
  });
}

export async function cancelMembership(userId: string): Promise<PublicUser | null> {
  if (!isUsingPostgres()) {
    return mutateLocalDatabase((db) => {
      const user = db.users.find((u) => u.id === userId);
      if (!user) return null;
      user.tier = "none";
      user.tierExpiresAt = undefined;
      return sanitizeUser(user);
    });
  }

  return withPgTransaction(async (client) => {
    const res = await client.query<{ id: string }>(
      "UPDATE users SET tier = 'none', tier_expires_at = NULL WHERE id = $1 RETURNING id",
      [userId]
    );
    if (res.rows.length === 0) return null;
    return loadPgUserById(userId, client);
  });
}

export async function createTrackedBet(
  userId: string,
  pickId: string,
  stake: number
): Promise<{ user: PublicUser } | { error: string }> {
  const betId = `bet-${crypto.randomUUID().slice(0, 8)}`;
  const createdAt = new Date().toISOString();
  const todayIso = createdAt.slice(0, 10);
  const roundedStake = Number(stake.toFixed(2));

  if (!isUsingPostgres()) {
    return mutateLocalDatabase((db) => {
      const user = db.users.find((u) => u.id === userId);
      if (!user) return { error: "Account not found." } as const;

      let targetPick: MatchPick | null = null;
      for (const ed of db.editions) {
        const found = ed.picks.find((p) => p.id === pickId);
        if (found) {
          targetPick = found;
          break;
        }
      }
      if (!targetPick) {
        return { error: "Selection not found." } as const;
      }

      const todayStaked = user.trackedBets
        .filter((b) => b.createdAt.startsWith(todayIso))
        .reduce((acc, b) => acc + b.stake, 0);

      if (todayStaked + stake > user.dailyStakeLimit) {
        return {
          error: `Responsible limit reached: your daily stake limit is $${user.dailyStakeLimit}. Adjust in Member Portal if needed.`,
        } as const;
      }

      user.trackedBets.unshift({
        id: betId,
        pickId: targetPick.id,
        matchLabel: `${targetPick.home} vs ${targetPick.away}`,
        league: targetPick.league,
        market: targetPick.market,
        odds: targetPick.odds,
        stake: roundedStake,
        outcome: targetPick.outcome,
        createdAt,
      });

      return { user: sanitizeUser(user) } as const;
    });
  }

  return withPgTransaction(async (client) => {
    const userRes = await client.query<{ daily_stake_limit: number }>(
      "SELECT daily_stake_limit FROM users WHERE id = $1 FOR UPDATE",
      [userId]
    );
    const userRow = userRes.rows[0];
    if (!userRow) return { error: "Account not found." } as const;

    const pickRes = await client.query<{
      id: string;
      home: string;
      away: string;
      league: string;
      market: string;
      odds: string | number;
      outcome: PickOutcome;
    }>(
      "SELECT id, home, away, league, market, odds, outcome FROM picks WHERE id = $1",
      [pickId]
    );
    const pick = pickRes.rows[0];
    if (!pick) {
      return { error: "Selection not found." } as const;
    }

    const sumRes = await client.query<{ total: string | number }>(
      `SELECT COALESCE(SUM(stake), 0) AS total
       FROM tracked_bets
       WHERE user_id = $1 AND created_at >= $2::timestamptz`,
      [userId, `${todayIso}T00:00:00.000Z`]
    );
    const todayStaked = Number(sumRes.rows[0]?.total ?? 0);

    if (todayStaked + stake > userRow.daily_stake_limit) {
      return {
        error: `Responsible limit reached: your daily stake limit is $${userRow.daily_stake_limit}. Adjust in Member Portal if needed.`,
      } as const;
    }

    await client.query(
      `INSERT INTO tracked_bets (
         id, user_id, pick_id, match_label, league, market, odds, stake, outcome, created_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        betId,
        userId,
        pick.id,
        `${pick.home} vs ${pick.away}`,
        pick.league,
        pick.market,
        Number(pick.odds),
        roundedStake,
        pick.outcome,
        createdAt,
      ]
    );

    const user = await loadPgUserById(userId, client);
    if (!user) return { error: "Account not found." } as const;
    return { user } as const;
  });
}

export async function deleteTrackedBet(
  userId: string,
  betId: string
): Promise<PublicUser | null> {
  if (!isUsingPostgres()) {
    return mutateLocalDatabase((db) => {
      const user = db.users.find((u) => u.id === userId);
      if (!user) return null;
      user.trackedBets = user.trackedBets.filter((b) => b.id !== betId);
      return sanitizeUser(user);
    });
  }

  return withPgTransaction(async (client) => {
    const userExists = await client.query<{ id: string }>(
      "SELECT id FROM users WHERE id = $1",
      [userId]
    );
    if (userExists.rows.length === 0) return null;

    await client.query("DELETE FROM tracked_bets WHERE id = $1 AND user_id = $2", [
      betId,
      userId,
    ]);
    return loadPgUserById(userId, client);
  });
}

export interface PublishEditionPickInput {
  league: string;
  time: string;
  home: string;
  away: string;
  market: string;
  odds: number;
  tag: string;
  confidence: number;
  summary: string;
  tacticalNote: string;
  h2h?: string;
  riskFactor?: string;
}

export interface PublishEditionInput {
  date: string;
  dayLabel: string;
  dateShort: string;
  analystNote: string;
  setAsToday?: boolean;
  picks: PublishEditionPickInput[];
}

function buildEditionFromInput(body: PublishEditionInput): DailyEdition {
  const builtPicks: MatchPick[] = body.picks.map((p, idx) => {
    const order = (idx + 1) as 1 | 2 | 3;
    const numericOdds = Math.max(1.05, Number(p.odds) || 1.4);
    return {
      id: `${body.date}-${order}`,
      editionDate: body.date,
      order,
      league: p.league.trim().toUpperCase(),
      time: p.time.trim() || "15:00",
      home: p.home.trim(),
      away: p.away.trim(),
      symbol: (p.home.trim()[0] ?? "H").toUpperCase(),
      awaySymbol: (p.away.trim()[0] ?? "A").toUpperCase(),
      market: p.market.trim(),
      odds: Number(numericOdds.toFixed(2)),
      tag: p.tag.trim().toUpperCase() || "VALUE",
      outcome: "pending",
      confidence: Math.min(99, Math.max(50, Number(p.confidence) || 78)),
      bookmakerOdds: [
        { bookie: "Pinnacle", odds: Number((numericOdds + 0.02).toFixed(2)) },
        { bookie: "Bet365", odds: Number(numericOdds.toFixed(2)) },
      ],
      analysis: {
        summary:
          p.summary.trim() ||
          "Tactical matchup and underlying expected-goals differential support this market line.",
        tacticalNote:
          p.tacticalNote.trim() ||
          "Pre-match form and squad availability align with our selection threshold.",
        homeForm: ["W", "D", "W", "W", "D"],
        awayForm: ["D", "L", "W", "D", "L"],
        h2h: p.h2h?.trim() || "Recent meetings align with expected match tempo.",
        keyMetrics: [
          { label: "Model Confidence", home: `${p.confidence ?? 78}%`, away: "—" },
          {
            label: "Implied Prob.",
            home: `${Math.round((1 / numericOdds) * 100)}%`,
            away: "—",
          },
        ],
        riskFactor:
          p.riskFactor?.trim() || "Monitor late starting XI updates 60m prior.",
      },
    };
  });

  const combined = computeCombinedOdds(builtPicks);
  return {
    date: body.date,
    dayLabel: body.dayLabel.trim().toUpperCase() || "DAILY",
    dateShort: body.dateShort.trim().toUpperCase() || body.date,
    editionLabel: "DAILY EDITION",
    combinedTarget: `${combined.toFixed(2)}`,
    analystNote:
      body.analystNote.trim() ||
      "Three disciplined selections curated by the Analyst Desk.",
    picks: builtPicks,
  };
}

export async function publishEdition(input: PublishEditionInput): Promise<{
  todayDate: string;
  edition: DailyEdition;
  editions: DailyEdition[];
}> {
  const newEdition = buildEditionFromInput(input);

  if (!isUsingPostgres()) {
    return mutateLocalDatabase((db) => {
      const existingIdx = db.editions.findIndex((e) => e.date === input.date);
      if (existingIdx >= 0) {
        db.editions[existingIdx] = newEdition;
      } else {
        db.editions.unshift(newEdition);
      }

      if (input.setAsToday) {
        db.todayDate = input.date;
      }

      return {
        todayDate: db.todayDate,
        edition: newEdition,
        editions: sortEditionsDesc(db.editions),
      };
    });
  }

  return withPgTransaction(async (client) => {
    await client.query(
      `INSERT INTO editions (
         date, day_label, date_short, edition_label, combined_target, analyst_note
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (date) DO UPDATE SET
         day_label = EXCLUDED.day_label,
         date_short = EXCLUDED.date_short,
         edition_label = EXCLUDED.edition_label,
         combined_target = EXCLUDED.combined_target,
         analyst_note = EXCLUDED.analyst_note`,
      [
        newEdition.date,
        newEdition.dayLabel,
        newEdition.dateShort,
        newEdition.editionLabel,
        newEdition.combinedTarget,
        newEdition.analystNote,
      ]
    );

    await client.query("DELETE FROM picks WHERE edition_date = $1", [newEdition.date]);

    for (const pick of newEdition.picks) {
      await client.query(
        `INSERT INTO picks (
           id, edition_date, pick_order, league, kickoff_time, home, away,
           symbol, away_symbol, market, odds, tag, outcome, final_score,
           confidence, bookmaker_odds, analysis
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16::jsonb, $17::jsonb)`,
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

    if (input.setAsToday) {
      await client.query(
        `INSERT INTO app_settings (key, value)
         VALUES ('todayDate', $1)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
        [input.date]
      );
    }

    const [settingsRows, editions] = await Promise.all([
      client.query<{ value: string }>(
        "SELECT value FROM app_settings WHERE key = 'todayDate'"
      ),
      loadPgEditions(client),
    ]);

    return {
      todayDate: settingsRows.rows[0]?.value ?? input.date,
      edition: newEdition,
      editions,
    };
  });
}

export async function settlePick(
  pickId: string,
  outcome: PickOutcome,
  finalScore?: string
): Promise<{
  updatedPickId: string;
  editionDate: string;
  editions: DailyEdition[];
} | null> {
  const cleanScore = finalScore?.trim() || null;

  if (!isUsingPostgres()) {
    return mutateLocalDatabase((db) => {
      let found = false;
      let editionDate = "";

      for (const ed of db.editions) {
        const pick = ed.picks.find((p) => p.id === pickId);
        if (pick) {
          pick.outcome = outcome;
          pick.finalScore = cleanScore ?? undefined;
          found = true;
          editionDate = ed.date;
          const allSettled = ed.picks.every((p) => p.outcome !== "pending");
          ed.editionLabel = allSettled ? "SETTLED EDITION" : "DAILY EDITION";
          break;
        }
      }

      if (!found) return null;

      for (const u of db.users) {
        for (const bet of u.trackedBets) {
          if (bet.pickId === pickId) {
            bet.outcome = outcome;
          }
        }
      }

      return {
        updatedPickId: pickId,
        editionDate,
        editions: sortEditionsDesc(db.editions),
      };
    });
  }

  return withPgTransaction(async (client) => {
    const pickRes = await client.query<{ edition_date: string }>(
      `UPDATE picks
       SET outcome = $1, final_score = $2
       WHERE id = $3
       RETURNING edition_date`,
      [outcome, cleanScore, pickId]
    );

    const editionDate = pickRes.rows[0]?.edition_date;
    if (!editionDate) return null;

    const pendingRes = await client.query<{ pending_count: number }>(
      `SELECT COUNT(*)::int AS pending_count
       FROM picks
       WHERE edition_date = $1 AND outcome = 'pending'`,
      [editionDate]
    );

    const allSettled = (pendingRes.rows[0]?.pending_count ?? 0) === 0;
    await client.query(
      "UPDATE editions SET edition_label = $1 WHERE date = $2",
      [allSettled ? "SETTLED EDITION" : "DAILY EDITION", editionDate]
    );

    await client.query(
      "UPDATE tracked_bets SET outcome = $1 WHERE pick_id = $2",
      [outcome, pickId]
    );

    const editions = await loadPgEditions(client);
    return {
      updatedPickId: pickId,
      editionDate,
      editions,
    };
  });
}

export async function checkDatabaseHealth(): Promise<{
  ok: boolean;
  driver: "postgres" | "local-json";
  error?: string;
}> {
  try {
    if (!isUsingPostgres()) {
      await readLocalDatabase();
      return { ok: true, driver: "local-json" };
    }
    await ensurePostgresReady();
    await getPool().query("SELECT 1");
    return { ok: true, driver: "postgres" };
  } catch (err) {
    return {
      ok: false,
      driver: getPostgresConnectionString() ? "postgres" : "local-json",
      error: err instanceof Error ? err.message : "Database check failed",
    };
  }
}

// ---------- Pay After Matches module ----------

interface PayAfterMatchRow {
  id: string;
  match_date: string;
  league: string;
  kickoff_time: string;
  home: string;
  away: string;
  market: string;
  odds: string | number;
  fee: string | number;
  confidence: number;
  analyst_note: string;
  outcome: PickOutcome;
  final_score: string | null;
  created_at: Date | string;
}

interface PayAfterPaymentRow {
  id: string;
  match_id: string;
  user_id: string;
  amount: string | number;
  status: "paid";
  paid_at: Date | string;
}

function mapPayAfterMatchRow(row: PayAfterMatchRow): PayAfterMatch {
  return {
    id: row.id,
    matchDate: row.match_date,
    league: row.league,
    time: row.kickoff_time,
    home: row.home,
    away: row.away,
    market: row.market,
    odds: Number(row.odds),
    fee: Number(row.fee),
    confidence: Number(row.confidence),
    analystNote: row.analyst_note,
    outcome: row.outcome,
    finalScore: row.final_score ?? undefined,
    createdAt: toIsoString(row.created_at),
  };
}

function mapPayAfterPaymentRow(row: PayAfterPaymentRow): PayAfterPayment {
  return {
    id: row.id,
    matchId: row.match_id,
    userId: row.user_id,
    amount: Number(row.amount),
    status: row.status,
    paidAt: toIsoString(row.paid_at),
  };
}

function sortPayAfterMatches(matches: PayAfterMatch[]): PayAfterMatch[] {
  return [...matches].sort((a, b) => {
    const dateCmp = b.matchDate.localeCompare(a.matchDate);
    if (dateCmp !== 0) return dateCmp;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export async function listPayAfterMatches(): Promise<PayAfterMatch[]> {
  if (!isUsingPostgres()) {
    const db = await readLocalDatabase();
    return sortPayAfterMatches(db.payAfterMatches ?? []);
  }

  const rows = await queryPg<PayAfterMatchRow>(
    `SELECT id, match_date, league, kickoff_time, home, away, market, odds, fee,
            confidence, analyst_note, outcome, final_score, created_at
     FROM pay_after_matches
     ORDER BY match_date DESC, created_at DESC`
  );
  return rows.map(mapPayAfterMatchRow);
}

export async function listPayAfterPayments(
  userId?: string
): Promise<PayAfterPayment[]> {
  if (!isUsingPostgres()) {
    const db = await readLocalDatabase();
    const all = db.payAfterPayments ?? [];
    const filtered = userId ? all.filter((p) => p.userId === userId) : all;
    return [...filtered].sort((a, b) => b.paidAt.localeCompare(a.paidAt));
  }

  const rows = userId
    ? await queryPg<PayAfterPaymentRow>(
        `SELECT id, match_id, user_id, amount, status, paid_at
         FROM pay_after_payments
         WHERE user_id = $1
         ORDER BY paid_at DESC`,
        [userId]
      )
    : await queryPg<PayAfterPaymentRow>(
        `SELECT id, match_id, user_id, amount, status, paid_at
         FROM pay_after_payments
         ORDER BY paid_at DESC`
      );
  return rows.map(mapPayAfterPaymentRow);
}

export async function listUsersForPayAfterAdmin(): Promise<PayAfterUserSummary[]> {
  if (!isUsingPostgres()) {
    const db = await readLocalDatabase();
    return [...db.users]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        tier: u.tier,
        payAfterAccess: Boolean(u.payAfterAccess),
        createdAt: u.createdAt,
      }));
  }

  const rows = await queryPg<{
    id: string;
    name: string;
    email: string;
    role: "member" | "analyst";
    tier: MembershipTier;
    pay_after_access: boolean;
    created_at: Date | string;
  }>(
    `SELECT id, name, email, role, tier, pay_after_access, created_at
     FROM users
     ORDER BY created_at DESC`
  );

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    email: r.email,
    role: r.role,
    tier: r.tier,
    payAfterAccess: Boolean(r.pay_after_access),
    createdAt: toIsoString(r.created_at),
  }));
}

export async function setUserPayAfterAccess(
  userId: string,
  enabled: boolean
): Promise<PayAfterUserSummary | null> {
  if (!isUsingPostgres()) {
    return mutateLocalDatabase((db) => {
      const user = db.users.find((u) => u.id === userId);
      if (!user) return null;
      user.payAfterAccess = enabled;
      return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        tier: user.tier,
        payAfterAccess: user.payAfterAccess,
        createdAt: user.createdAt,
      };
    });
  }

  const rows = await queryPg<{
    id: string;
    name: string;
    email: string;
    role: "member" | "analyst";
    tier: MembershipTier;
    pay_after_access: boolean;
    created_at: Date | string;
  }>(
    `UPDATE users
     SET pay_after_access = $1
     WHERE id = $2
     RETURNING id, name, email, role, tier, pay_after_access, created_at`,
    [enabled, userId]
  );

  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    tier: row.tier,
    payAfterAccess: Boolean(row.pay_after_access),
    createdAt: toIsoString(row.created_at),
  };
}

export interface CreatePayAfterMatchInput {
  matchDate: string;
  league: string;
  time: string;
  home: string;
  away: string;
  market: string;
  odds: number;
  fee: number;
  confidence: number;
  analystNote: string;
}

export async function createPayAfterMatch(
  input: CreatePayAfterMatchInput
): Promise<PayAfterMatch> {
  const id = `pam-${input.matchDate}-${crypto.randomUUID().slice(0, 6)}`;
  const createdAt = new Date().toISOString();
  const match: PayAfterMatch = {
    id,
    matchDate: input.matchDate,
    league: input.league.trim().toUpperCase(),
    time: input.time.trim(),
    home: input.home.trim(),
    away: input.away.trim(),
    market: input.market.trim(),
    odds: Number(Number(input.odds).toFixed(2)),
    fee: Number(Number(input.fee).toFixed(2)),
    confidence: Math.min(99, Math.max(50, Math.round(Number(input.confidence)))),
    analystNote: input.analystNote.trim(),
    outcome: "pending",
    createdAt,
  };

  if (!isUsingPostgres()) {
    await mutateLocalDatabase((db) => {
      db.payAfterMatches ??= [];
      db.payAfterMatches.unshift(match);
    });
    return match;
  }

  const rows = await queryPg<PayAfterMatchRow>(
    `INSERT INTO pay_after_matches (
       id, match_date, league, kickoff_time, home, away, market, odds, fee,
       confidence, analyst_note, outcome, created_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'pending', $12)
     RETURNING id, match_date, league, kickoff_time, home, away, market, odds, fee,
               confidence, analyst_note, outcome, final_score, created_at`,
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
      match.createdAt,
    ]
  );

  return mapPayAfterMatchRow(rows[0]);
}

export async function settlePayAfterMatch(
  matchId: string,
  outcome: PickOutcome,
  finalScore?: string
): Promise<PayAfterMatch | null> {
  const cleanScore = finalScore?.trim() || undefined;

  if (!isUsingPostgres()) {
    return mutateLocalDatabase((db) => {
      const target = (db.payAfterMatches ?? []).find((m) => m.id === matchId);
      if (!target) return null;
      target.outcome = outcome;
      target.finalScore = cleanScore;
      return { ...target };
    });
  }

  const rows = await queryPg<PayAfterMatchRow>(
    `UPDATE pay_after_matches
     SET outcome = $1, final_score = $2
     WHERE id = $3
     RETURNING id, match_date, league, kickoff_time, home, away, market, odds, fee,
               confidence, analyst_note, outcome, final_score, created_at`,
    [outcome, cleanScore ?? null, matchId]
  );

  return rows[0] ? mapPayAfterMatchRow(rows[0]) : null;
}

export async function deletePayAfterMatch(matchId: string): Promise<boolean> {
  if (!isUsingPostgres()) {
    return mutateLocalDatabase((db) => {
      const before = (db.payAfterMatches ?? []).length;
      db.payAfterMatches = (db.payAfterMatches ?? []).filter(
        (m) => m.id !== matchId
      );
      db.payAfterPayments = (db.payAfterPayments ?? []).filter(
        (p) => p.matchId !== matchId
      );
      return db.payAfterMatches.length < before;
    });
  }

  const rows = await queryPg<{ id: string }>(
    `DELETE FROM pay_after_matches WHERE id = $1 RETURNING id`,
    [matchId]
  );
  return rows.length > 0;
}

export async function recordPayAfterPayment(
  matchId: string,
  userId: string
): Promise<{ payment: PayAfterPayment } | { error: string }> {
  const paidAt = new Date().toISOString();

  if (!isUsingPostgres()) {
    return mutateLocalDatabase((db) => {
      const match = (db.payAfterMatches ?? []).find((m) => m.id === matchId);
      if (!match) return { error: "Pay-after match not found." } as const;
      if (match.outcome !== "won") {
        return { error: "Only won matches require payment." } as const;
      }

      db.payAfterPayments ??= [];
      const existing = db.payAfterPayments.find(
        (p) => p.matchId === matchId && p.userId === userId
      );
      if (existing) {
        return { payment: existing } as const;
      }

      const payment: PayAfterPayment = {
        id: `pap-${crypto.randomUUID().slice(0, 8)}`,
        matchId,
        userId,
        amount: match.fee,
        status: "paid",
        paidAt,
      };
      db.payAfterPayments.unshift(payment);
      return { payment } as const;
    });
  }

  return withPgTransaction(async (client) => {
    const matchRes = await client.query<{ fee: string | number; outcome: PickOutcome }>(
      `SELECT fee, outcome FROM pay_after_matches WHERE id = $1`,
      [matchId]
    );
    const match = matchRes.rows[0];
    if (!match) {
      return { error: "Pay-after match not found." } as const;
    }
    if (match.outcome !== "won") {
      return { error: "Only won matches require payment." } as const;
    }

    const existingRes = await client.query<PayAfterPaymentRow>(
      `SELECT id, match_id, user_id, amount, status, paid_at
       FROM pay_after_payments
       WHERE match_id = $1 AND user_id = $2`,
      [matchId, userId]
    );
    if (existingRes.rows[0]) {
      return { payment: mapPayAfterPaymentRow(existingRes.rows[0]) } as const;
    }

    const id = `pap-${crypto.randomUUID().slice(0, 8)}`;
    const insertRes = await client.query<PayAfterPaymentRow>(
      `INSERT INTO pay_after_payments (id, match_id, user_id, amount, status, paid_at)
       VALUES ($1, $2, $3, $4, 'paid', $5)
       RETURNING id, match_id, user_id, amount, status, paid_at`,
      [id, matchId, userId, Number(match.fee), paidAt]
    );

    return { payment: mapPayAfterPaymentRow(insertRes.rows[0]) } as const;
  });
}

// ---------- Admin Contact / Support Chat ----------

interface AdminMessageRow {
  id: string;
  user_id: string | null;
  sender_name: string;
  sender_email: string;
  subject: string;
  message: string;
  status: "unread" | "read" | "replied";
  admin_reply: string | null;
  replied_at: Date | string | null;
  created_at: Date | string;
}

function mapAdminMessageRow(row: AdminMessageRow): AdminChatMessage {
  return {
    id: row.id,
    userId: row.user_id ?? undefined,
    senderName: row.sender_name,
    senderEmail: row.sender_email,
    subject: row.subject,
    message: row.message,
    status: row.status,
    adminReply: row.admin_reply ?? undefined,
    repliedAt: row.replied_at ? toIsoString(row.replied_at) : undefined,
    createdAt: toIsoString(row.created_at),
  };
}

export async function listAdminMessages(filter?: {
  userId?: string;
  email?: string;
}): Promise<AdminChatMessage[]> {
  if (!isUsingPostgres()) {
    const db = await readLocalDatabase();
    let list = db.adminMessages ?? [];
    if (filter?.userId || filter?.email) {
      const targetEmail = filter.email?.toLowerCase();
      list = list.filter(
        (m) =>
          (filter.userId && m.userId === filter.userId) ||
          (targetEmail && m.senderEmail.toLowerCase() === targetEmail)
      );
    }
    return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  if (filter?.userId || filter?.email) {
    const rows = await queryPg<AdminMessageRow>(
      `SELECT id, user_id, sender_name, sender_email, subject, message, status,
              admin_reply, replied_at, created_at
       FROM admin_messages
       WHERE ($1::text IS NOT NULL AND user_id = $1)
          OR ($2::text IS NOT NULL AND LOWER(sender_email) = LOWER($2))
       ORDER BY created_at DESC`,
      [filter.userId ?? null, filter.email ?? null]
    );
    return rows.map(mapAdminMessageRow);
  }

  const rows = await queryPg<AdminMessageRow>(
    `SELECT id, user_id, sender_name, sender_email, subject, message, status,
            admin_reply, replied_at, created_at
     FROM admin_messages
     ORDER BY created_at DESC`
  );
  return rows.map(mapAdminMessageRow);
}

export async function createAdminMessage(input: {
  userId?: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
}): Promise<AdminChatMessage> {
  const createdAt = new Date().toISOString();
  const msg: AdminChatMessage = {
    id: `msg-${crypto.randomUUID().slice(0, 8)}`,
    userId: input.userId,
    senderName: input.senderName.trim(),
    senderEmail: input.senderEmail.trim().toLowerCase(),
    subject: input.subject.trim() || "General Inquiry",
    message: input.message.trim(),
    status: "unread",
    createdAt,
  };

  if (!isUsingPostgres()) {
    await mutateLocalDatabase((db) => {
      db.adminMessages ??= [];
      db.adminMessages.unshift(msg);
    });
    return msg;
  }

  const rows = await queryPg<AdminMessageRow>(
    `INSERT INTO admin_messages (
       id, user_id, sender_name, sender_email, subject, message, status, created_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, 'unread', $7)
     RETURNING id, user_id, sender_name, sender_email, subject, message, status,
               admin_reply, replied_at, created_at`,
    [
      msg.id,
      msg.userId ?? null,
      msg.senderName,
      msg.senderEmail,
      msg.subject,
      msg.message,
      msg.createdAt,
    ]
  );

  return mapAdminMessageRow(rows[0]);
}

export async function replyAdminMessage(
  id: string,
  adminReply: string
): Promise<AdminChatMessage | null> {
  const cleanReply = adminReply.trim();
  const repliedAt = new Date().toISOString();

  if (!isUsingPostgres()) {
    return mutateLocalDatabase((db) => {
      const target = (db.adminMessages ?? []).find((m) => m.id === id);
      if (!target) return null;
      target.adminReply = cleanReply;
      target.repliedAt = repliedAt;
      target.status = "replied";
      return { ...target };
    });
  }

  const rows = await queryPg<AdminMessageRow>(
    `UPDATE admin_messages
     SET admin_reply = $1, replied_at = $2, status = 'replied'
     WHERE id = $3
     RETURNING id, user_id, sender_name, sender_email, subject, message, status,
               admin_reply, replied_at, created_at`,
    [cleanReply, repliedAt, id]
  );

  return rows[0] ? mapAdminMessageRow(rows[0]) : null;
}

export async function markAdminMessageRead(
  id: string
): Promise<AdminChatMessage | null> {
  if (!isUsingPostgres()) {
    return mutateLocalDatabase((db) => {
      const target = (db.adminMessages ?? []).find((m) => m.id === id);
      if (!target) return null;
      if (target.status === "unread") {
        target.status = "read";
      }
      return { ...target };
    });
  }

  const rows = await queryPg<AdminMessageRow>(
    `UPDATE admin_messages
     SET status = CASE WHEN status = 'unread' THEN 'read' ELSE status END
     WHERE id = $1
     RETURNING id, user_id, sender_name, sender_email, subject, message, status,
               admin_reply, replied_at, created_at`,
    [id]
  );

  return rows[0] ? mapAdminMessageRow(rows[0]) : null;
}

// ---------- Site Settings & Admin User Management ----------

export async function getSiteSettings(): Promise<SiteSettings> {
  if (!isUsingPostgres()) {
    const db = await readLocalDatabase();
    return {
      ...DEFAULT_SITE_SETTINGS,
      ...(db.siteSettings ?? {}),
    };
  }

  const rows = await queryPg<{ value: string }>(
    `SELECT value FROM app_settings WHERE key = 'siteSettings'`
  );
  if (!rows[0]?.value) {
    return { ...DEFAULT_SITE_SETTINGS };
  }
  try {
    const parsed = JSON.parse(rows[0].value) as Partial<SiteSettings>;
    return { ...DEFAULT_SITE_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SITE_SETTINGS };
  }
}

export async function updateSiteSettings(params: {
  settings: Partial<SiteSettings>;
  todayDate?: string;
}): Promise<{ siteSettings: SiteSettings; todayDate: string }> {
  if (!isUsingPostgres()) {
    return mutateLocalDatabase((db) => {
      const next: SiteSettings = {
        ...DEFAULT_SITE_SETTINGS,
        ...(db.siteSettings ?? {}),
        ...params.settings,
      };
      db.siteSettings = next;
      if (params.todayDate && params.todayDate.trim()) {
        db.todayDate = params.todayDate.trim();
      }
      return { siteSettings: next, todayDate: db.todayDate };
    });
  }

  return withPgTransaction(async (client) => {
    const existingRes = await client.query<{ value: string }>(
      `SELECT value FROM app_settings WHERE key = 'siteSettings'`
    );
    let current = { ...DEFAULT_SITE_SETTINGS };
    if (existingRes.rows[0]?.value) {
      try {
        current = { ...current, ...JSON.parse(existingRes.rows[0].value) };
      } catch {
        // ignore invalid JSON
      }
    }
    const next: SiteSettings = { ...current, ...params.settings };
    await client.query(
      `INSERT INTO app_settings (key, value)
       VALUES ('siteSettings', $1)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [JSON.stringify(next)]
    );

    if (params.todayDate && params.todayDate.trim()) {
      await client.query(
        `INSERT INTO app_settings (key, value)
         VALUES ('todayDate', $1)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
        [params.todayDate.trim()]
      );
    }

    const todayRes = await client.query<{ value: string }>(
      `SELECT value FROM app_settings WHERE key = 'todayDate'`
    );
    return {
      siteSettings: next,
      todayDate: todayRes.rows[0]?.value ?? "2026-12-17",
    };
  });
}

export async function listAllUsersForAdmin(): Promise<AdminUserDetail[]> {
  if (!isUsingPostgres()) {
    const db = await readLocalDatabase();
    return [...db.users]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        tier: u.tier,
        tierExpiresAt: u.tierExpiresAt,
        payAfterAccess: Boolean(u.payAfterAccess),
        invoices: u.invoices ?? [],
        trackedBetsCount: (u.trackedBets ?? []).length,
        createdAt: u.createdAt,
      }));
  }

  const [userRows, invoiceRows, betCounts] = await Promise.all([
    queryPg<{
      id: string;
      name: string;
      email: string;
      role: "member" | "analyst";
      tier: MembershipTier;
      tier_expires_at: Date | string | null;
      pay_after_access: boolean;
      created_at: Date | string;
    }>(
      `SELECT id, name, email, role, tier, tier_expires_at, pay_after_access, created_at
       FROM users
       ORDER BY created_at DESC`
    ),
    queryPg<InvoiceRow>(
      `SELECT id, user_id, plan_id, plan_name, amount, promo_code, payment_method, status, date
       FROM invoices
       ORDER BY date DESC`
    ),
    queryPg<{ user_id: string; cnt: number }>(
      `SELECT user_id, COUNT(*)::int AS cnt FROM tracked_bets GROUP BY user_id`
    ),
  ]);

  const invMap = new Map<string, InvoiceRecord[]>();
  for (const inv of invoiceRows) {
    const list = invMap.get(inv.user_id) ?? [];
    list.push({
      id: inv.id,
      planId: inv.plan_id,
      planName: inv.plan_name,
      amount: Number(inv.amount),
      promoCode: inv.promo_code ?? undefined,
      paymentMethod: inv.payment_method,
      status: inv.status,
      date: toIsoString(inv.date),
    });
    invMap.set(inv.user_id, list);
  }

  const betCountMap = new Map<string, number>();
  for (const b of betCounts) {
    betCountMap.set(b.user_id, Number(b.cnt));
  }

  return userRows.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    tier: u.tier,
    tierExpiresAt: u.tier_expires_at ? toIsoString(u.tier_expires_at) : undefined,
    payAfterAccess: Boolean(u.pay_after_access),
    invoices: invMap.get(u.id) ?? [],
    trackedBetsCount: betCountMap.get(u.id) ?? 0,
    createdAt: toIsoString(u.created_at),
  }));
}

export async function adminUpdateUserMembership(
  userId: string,
  updates: {
    tier?: MembershipTier;
    payAfterAccess?: boolean;
    role?: "member" | "analyst";
  }
): Promise<AdminUserDetail | null> {
  const tierDays: Record<Exclude<MembershipTier, "none">, number> = {
    daily: 1,
    weekly: 7,
    monthly: 30,
  };

  if (!isUsingPostgres()) {
    return mutateLocalDatabase((db) => {
      const user = db.users.find((u) => u.id === userId);
      if (!user) return null;

      if (updates.tier !== undefined) {
        user.tier = updates.tier;
        if (updates.tier === "none") {
          user.tierExpiresAt = undefined;
        } else {
          const days = tierDays[updates.tier];
          user.tierExpiresAt = new Date(
            Date.now() + days * 24 * 60 * 60 * 1000
          ).toISOString();
        }
      }
      if (typeof updates.payAfterAccess === "boolean") {
        user.payAfterAccess = updates.payAfterAccess;
      }
      if (updates.role) {
        user.role = updates.role;
      }

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        tier: user.tier,
        tierExpiresAt: user.tierExpiresAt,
        payAfterAccess: Boolean(user.payAfterAccess),
        invoices: user.invoices ?? [],
        trackedBetsCount: (user.trackedBets ?? []).length,
        createdAt: user.createdAt,
      };
    });
  }

  if (updates.tier !== undefined) {
    const expiryIso =
      updates.tier === "none"
        ? null
        : new Date(
            Date.now() + tierDays[updates.tier] * 24 * 60 * 60 * 1000
          ).toISOString();
    await queryPg(
      `UPDATE users SET tier = $1, tier_expires_at = $2 WHERE id = $3`,
      [updates.tier, expiryIso, userId]
    );
  }
  if (typeof updates.payAfterAccess === "boolean") {
    await queryPg(
      `UPDATE users SET pay_after_access = $1 WHERE id = $2`,
      [updates.payAfterAccess, userId]
    );
  }
  if (updates.role) {
    await queryPg(`UPDATE users SET role = $1 WHERE id = $2`, [
      updates.role,
      userId,
    ]);
  }

  const all = await listAllUsersForAdmin();
  return all.find((u) => u.id === userId) ?? null;
}
