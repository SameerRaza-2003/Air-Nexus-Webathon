"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/session";
import { runDeadlineAgent } from "@/agents/deadlines";
import { runAll } from "@/agents/orchestrator";
import { sendDigest } from "@/agents/alerts";
import { errorMessage, logRun } from "@/agents/log";
import type { ActionResult } from "@/components/action-button";

export async function syncClassroom(): Promise<ActionResult> {
  const user = await requireUser();
  try {
    const r = await runDeadlineAgent(user.email);
    revalidatePath("/", "layout");
    return {
      ok: true,
      message: `${r.fromWork + r.fromAnnouncements} items from ${r.courses} courses, ${r.calendared} new on your calendar.`,
    };
  } catch (err) {
    await logRun(user.email, "Deadlines", `Classroom sync failed: ${errorMessage(err)}`, "urgent");
    return { ok: false, message: errorMessage(err) };
  }
}

export async function runAgents(): Promise<ActionResult> {
  const user = await requireUser();
  const r = await runAll(user.email);
  revalidatePath("/", "layout");
  return r.failed
    ? { ok: false, message: `${r.ran - r.failed} of ${r.ran} agents finished. See the log.` }
    : { ok: true, message: `All ${r.ran} agents finished.` };
}

export async function emailDigest(): Promise<ActionResult> {
  const user = await requireUser();
  try {
    const r = await sendDigest(user.email);
    revalidatePath("/today");
    return { ok: true, message: `Sent to ${user.email} (${r.urgent} urgent).` };
  } catch (err) {
    return { ok: false, message: errorMessage(err) };
  }
}
