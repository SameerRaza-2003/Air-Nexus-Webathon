import { NextResponse, type NextRequest } from "next/server";
import { isNotNull } from "drizzle-orm";
import { db, users } from "@/db";
import { runAll } from "@/agents/orchestrator";
import { sendDigest } from "@/agents/alerts";
import { errorMessage, logRun } from "@/agents/log";

export const maxDuration = 300;

/** Daily run for every signed-in student: refresh all agents, then email the digest. */
export async function GET(req: NextRequest) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const all = await db.query.users.findMany({ where: isNotNull(users.refreshToken), columns: { email: true } });
  const results: Record<string, string> = {};
  for (const { email } of all) {
    try {
      const r = await runAll(email);
      await sendDigest(email);
      results[email] = `ok (${r.failed} failed)`;
    } catch (err) {
      results[email] = errorMessage(err);
      await logRun(email, "Saathi", `Daily run failed: ${errorMessage(err)}`, "urgent");
    }
  }
  return NextResponse.json({ users: all.length, results });
}
