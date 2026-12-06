import { drizzle } from "drizzle-orm/libsql";
import { createClient } from "@libsql/client";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { janusClient?: ReturnType<typeof createClient> };

const client =
  globalForDb.janusClient ??
  createClient({
    url: process.env.DATABASE_URL || process.env.TURSO_DATABASE_URL || "file:janus.db",
    authToken: process.env.DATABASE_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN || undefined,
  });

if (process.env.NODE_ENV !== "production") globalForDb.janusClient = client;

export const db = drizzle(client, { schema });
export * from "./schema";
