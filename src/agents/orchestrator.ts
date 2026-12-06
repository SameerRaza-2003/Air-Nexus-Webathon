import "server-only";
import { runDeadlineAgent } from "./deadlines";
import { computeAlerts } from "./alerts";
import { errorMessage, logRun, type AgentName } from "./log";

type Step = { agent: AgentName; run: (email: string) => Promise<unknown> };

const steps: Step[] = [
  { agent: "Deadlines", run: runDeadlineAgent },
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
