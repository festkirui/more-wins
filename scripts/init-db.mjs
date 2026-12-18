import fs from "node:fs";
import path from "node:path";
import { createPool as createVercelPool } from "@vercel/postgres";
import pg from "pg";

const { Pool: PgPool } = pg;

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf-8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

function getConnectionString() {
  return (
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    ""
  ).trim();
}

function resolveSsl(connectionString) {
  if (connectionString.toLowerCase().includes("sslmode=disable")) return false;
  try {
    const host = new URL(connectionString).hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host === "::1") {
      return false;
    }
  } catch {
    // Use TLS by default for hosted Postgres URLs
  }
  return { rejectUnauthorized: false };
}

async function main() {
  const rootDir = process.cwd();
  loadEnvFile(path.join(rootDir, ".env.local"));
  loadEnvFile(path.join(rootDir, ".env"));

  const connectionString = getConnectionString();
  if (!connectionString) {
    console.error(
      "Missing POSTGRES_URL or DATABASE_URL. Run `vercel env pull .env.local` or copy .env.example to .env.local."
    );
    process.exit(1);
  }

  const schemaPath = path.join(rootDir, "src", "db", "schema.sql");
  const sql = fs.readFileSync(schemaPath, "utf-8");

  const useVercelSdk = connectionString.includes("-pooler.");
  const pool = useVercelSdk
    ? createVercelPool({ connectionString })
    : new PgPool({
        connectionString,
        ssl: resolveSsl(connectionString),
      });

  try {
    const statements = sql
      .split(/;\s*\r?\n/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !s.startsWith("--"));

    for (const stmt of statements) {
      await pool.query(stmt);
    }

    const tablesRes = await pool.query(
      `SELECT tablename
       FROM pg_tables
       WHERE schemaname = 'public'
       ORDER BY tablename`
    );
    console.log(
      `PostgreSQL (${useVercelSdk ? "@vercel/postgres" : "pg"}) tables ready:`,
      tablesRes.rows.map((r) => r.tablename).join(", ")
    );
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Failed to initialize database tables:", err.message || err);
  process.exit(1);
});
