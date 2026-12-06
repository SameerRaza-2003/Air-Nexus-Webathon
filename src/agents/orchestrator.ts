import "server-only";
import { eq } from "drizzle-orm";
import { db, courses } from "@/db";
import { runDeadlineAgent } from "./deadlines";
import { computeAlerts } from "./alerts";
import { buildPlan } from "./planner";
import { runInternshipAgent } from "./internships";
import { errorMessage, logRun, type AgentName } from "./log";

type Step = { agent: AgentName; run: (email: string) => Promise<unknown> };

const steps: Step[] = [
  { agent: "Deadlines", run: runDeadlineAgent },
  {
    agent: "Planner",
    run: async (email) => {
      const any = await db.query.courses.findFirst({ where: eq(courses.userEmail, email) });
      if (!any) return logRun(email, "Planner", "Waiting for marks from the portal before planning study time.", "plain");
      return buildPlan(email, false);
    },
  },
  { agent: "Internships", run: runInternshipAgent },
  {
    agent: "Alerts",
    run: async (email) => {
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
    },
  },
];

/** Runs every agent in order. One agent failing never stops the others. */
export async function runAll(email: string) {
  let failed = 0;
  for (const step of steps) {
    try {
      await step.run(email);
    } catch (err) {
      failed++;
      await logRun(email, step.agent, `Stopped: ${errorMessage(err)}`, "urgent");
    }
  }
  return { ran: steps.length, failed };
}
