"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/session";
import { runDeadlineAgent } from "@/agents/deadlines";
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
