import "server-only";
import { and, asc, eq, gte } from "drizzle-orm";
import { db, courses, agentRuns } from "@/db";
import { runDeadlineAgent } from "./deadlines";
import { computeAlerts } from "./alerts";
import { buildPlan } from "./planner";
import { runInternshipAgent } from "./internships";
import { syncAttendanceReminders } from "./attendance-reminders";
import { errorMessage, logRun, type AgentName } from "./log";

export type WorkflowAgent = "Deadlines" | "Planner" | "Internships" | "Alerts";

/** What each step reads and produces, shown in the workflow view. */
export const WORKFLOW: { agent: WorkflowAgent; reads: string; does: string }[] = [
  { agent: "Deadlines", reads: "Google Classroom coursework, submissions and announcements", does: "Adds pending work and announced quizzes to your calendar" },
  { agent: "Planner", reads: "Portal marks, credit hours, upcoming deadlines and your calendar", does: "Ranks subjects by need and plans study blocks" },
  { agent: "Internships", reads: "Internship mail in Gmail and your CV", does: "Scores each listing and drafts or sends applications" },
  { agent: "Alerts", reads: "Everything above plus attendance", does: "Raises overdue, due-in-24h and this-week alerts; puts attendance risks on your calendar" },
];

const steps: Record<WorkflowAgent, (email: string) => Promise<unknown>> = {
  Deadlines: runDeadlineAgent,
  Planner: async (email) => {
    const any = await db.query.courses.findFirst({ where: eq(courses.userEmail, email) });
    if (!any) return logRun(email, "Planner", "Waiting for marks from the portal before planning study time.", "plain");
    return buildPlan(email, false);
  },
  Internships: runInternshipAgent,
  Alerts: async (email) => {
    const alerts = await computeAlerts(email);
    const urgent = alerts.filter((a) => a.level === "urgent").length;
    await logRun(
      email,
      "Alerts",
      alerts.length
        ? `${urgent} urgent, ${alerts.length - urgent} to watch. ${alerts[0].title}.`
        : "Checked every deadline and attendance figure. Nothing needs you right now.",
      urgent ? "urgent" : alerts.length ? "watch" : "safe",
    );
    try {
      await syncAttendanceReminders(email);
    } catch (err) {
      await logRun(email, "Alerts", `Could not update attendance reminders on your calendar: ${errorMessage(err)}`, "watch");
    }
  },
};

export function isWorkflowAgent(v: string): v is WorkflowAgent {
  return v in steps;
}

export type StepResult = {
  agent: WorkflowAgent;
  ok: boolean;
  ms: number;
  logs: { agent: string; summary: string; tone: "urgent" | "watch" | "safe" | "note" | "plain" }[];
};

/** Runs one agent and returns the log entries it wrote. Errors are logged, never thrown. */
export async function runStep(email: string, agent: WorkflowAgent): Promise<StepResult> {
  const started = Date.now();
  let ok = true;
  try {
    await steps[agent](email);
  } catch (err) {
    ok = false;
    await logRun(email, agent as AgentName, `Stopped: ${errorMessage(err)}`, "urgent");
  }
  const logs = await db.query.agentRuns.findMany({
    where: and(eq(agentRuns.userEmail, email), gte(agentRuns.createdAt, started)),
    orderBy: asc(agentRuns.createdAt),
    columns: { agent: true, summary: true, tone: true },
  });
  return { agent, ok, ms: Date.now() - started, logs };
}

/** Runs every agent in order. One agent failing never stops the others. */
export async function runAll(email: string) {
  let failed = 0;
  for (const { agent } of WORKFLOW) {
    if (!(await runStep(email, agent)).ok) failed++;
  }
  return { ran: WORKFLOW.length, failed };
}
