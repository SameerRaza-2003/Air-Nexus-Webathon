import { defineConfig } from "drizzle-kit";

const url = process.env.DATABASE_URL ?? "file:janus.db";

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: url.startsWith("libsql://") ? "turso" : "sqlite",
  dbCredentials: url.startsWith("libsql://")
    ? { url, authToken: process.env.DATABASE_AUTH_TOKEN }
    : { url },
});
