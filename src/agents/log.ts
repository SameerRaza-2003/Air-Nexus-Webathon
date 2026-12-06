import "server-only";
import { db, agentRuns } from "@/db";

export type AgentName = "Deadlines" | "Alerts" | "Portal" | "Planner" | "Hamkhayal" | "Internships" | "Saathi";
type Tone = "urgent" | "watch" | "safe" | "note" | "plain";

export async function logRun(userEmail: string, agent: AgentName, summary: string, tone: Tone = "plain") {
  await db.insert(agentRuns).values({ userEmail, agent, summary, tone });
}

export function errorMessage(err: unknown) {
  return err instanceof Error ? err.message : String(err);
}
