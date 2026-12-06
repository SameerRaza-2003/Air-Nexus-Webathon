import dns from "node:dns";
import net from "node:net";
import path from "node:path";
import { migrate } from "drizzle-orm/libsql/migrator";
import { db } from "./db";

// On slow or IPv6-broken networks Node's happy-eyeballs gives up after 250ms per address,
// which makes calls to Google time out. Prefer IPv4 and give each attempt longer.
dns.setDefaultResultOrder("ipv4first");
net.setDefaultAutoSelectFamilyAttemptTimeout(3000);

// Create or update tables on boot so a fresh Turso database works with no manual step.
export async function migrateDb() {
  try {
    await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  } catch (err) {
    console.error("[saathi] database migration failed", err);
  }
}
