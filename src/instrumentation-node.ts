import dns from "node:dns";
import net from "node:net";
import path from "node:path";
import { readdir, readFile } from "node:fs/promises";
import { sql } from "drizzle-orm";
import { db } from "./db";

// On slow or IPv6-broken networks Node's happy-eyeballs gives up after 250ms per address,
// which makes calls to Google time out. Prefer IPv4 and give each attempt longer.
dns.setDefaultResultOrder("ipv4first");
net.setDefaultAutoSelectFamilyAttemptTimeout(3000);

/** Errors that mean the statement's change is already in the database. */
const ALREADY_APPLIED = /already exists|duplicate column/i;

/**
 * Applies drizzle/*.sql on boot so a fresh Turso database works with no manual step.
 * Each statement runs on its own and "already exists" errors are skipped, so a half-applied
 * migration (two serverless instances booting at once) heals itself on the next start.
 */
export async function migrateDb() {
  try {
    const dir = path.join(process.cwd(), "drizzle");
    const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
    await db.run(sql`CREATE TABLE IF NOT EXISTS _saathi_migrations (name text PRIMARY KEY NOT NULL, applied_at integer NOT NULL)`);
    const done = new Set(
      (await db.all<{ name: string }>(sql`SELECT name FROM _saathi_migrations`)).map((r) => r.name),
    );

    for (const file of files) {
      if (done.has(file)) continue;
      const statements = (await readFile(path.join(dir, file), "utf8"))
        .split("--> statement-breakpoint")
        .map((s) => s.trim())
        .filter(Boolean);
      for (const statement of statements) {
        try {
          await db.run(sql.raw(statement));
        } catch (err) {
          const msg = err instanceof Error ? `${err.message} ${String((err as { cause?: unknown }).cause ?? "")}` : String(err);
          if (!ALREADY_APPLIED.test(msg)) throw err;
        }
      }
      await db.run(sql`INSERT OR IGNORE INTO _saathi_migrations (name, applied_at) VALUES (${file}, ${Date.now()})`);
    }
  } catch (err) {
    console.error("[saathi] database migration failed", err);
  }
}
