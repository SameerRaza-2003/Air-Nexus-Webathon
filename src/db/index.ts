import { drizzle } from "drizzle-orm/libsql";
import { createClient } from "@libsql/client";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { janusClient?: ReturnType<typeof createClient> };

/**
 * Picks the first remote (libsql/https) database from the env. Vercel's Turso integration
 * may add a prefix, so a few names are checked. A local `file:` URL is only used off Vercel,
 * because serverless functions cannot write to disk.
 */
function connection() {
  const env = process.env;
  const candidates: [string | undefined, string | undefined][] = [
    [env.DATABASE_URL, env.DATABASE_AUTH_TOKEN],
    [env.TURSO_DATABASE_URL, env.TURSO_AUTH_TOKEN],
    [env.DATABASE_TURSO_DATABASE_URL, env.DATABASE_TURSO_AUTH_TOKEN],
    [env.STORAGE_TURSO_DATABASE_URL, env.STORAGE_TURSO_AUTH_TOKEN],
  ];
  const remote = candidates.find(([url]) => url && !url.startsWith("file:"));
  if (remote) return { url: remote[0]!, authToken: remote[1] || undefined };
  if (env.VERCEL) throw new Error("No Turso database configured. Connect Turso to this Vercel project.");
  return { url: env.DATABASE_URL || "file:janus.db" };
}

const client = globalForDb.janusClient ?? createClient(connection());

if (process.env.NODE_ENV !== "production") globalForDb.janusClient = client;

export const db = drizzle(client, { schema });
export * from "./schema";
