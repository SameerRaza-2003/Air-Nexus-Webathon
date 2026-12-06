"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/session";
import { runDeadlineAgent } from "@/agents/deadlines";
import { runStep, isWorkflowAgent, type StepResult } from "@/agents/orchestrator";
import { sendDigest } from "@/agents/alerts";
import { ingestPortal } from "@/agents/portal";
import { buildPlan } from "@/agents/planner";
import { errorMessage, logRun } from "@/agents/log";
import { syncAttendanceReminders } from "@/agents/attendance-reminders";
import { fmt } from "@/lib/time";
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

/** Runs a single workflow step so the Today page can show progress agent by agent. */
export async function runAgentStep(agent: string): Promise<StepResult> {
  const user = await requireUser();
  if (!isWorkflowAgent(agent)) throw new Error(`Unknown agent: ${agent}`);
  const r = await runStep(user.email, agent);
  revalidatePath("/", "layout");
  return r;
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

export async function importMarks(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const text = String(form.get("text") ?? "").trim();
  const file = form.get("image");
  const image =
    file instanceof File && file.size > 0
      ? { base64: Buffer.from(await file.arrayBuffer()).toString("base64"), mediaType: file.type || "image/png" }
      : undefined;
  if (!text && !image) return { ok: false, message: "Paste the page text or attach a screenshot." };
  try {
    const r = await ingestPortal(user.email, { text, image, title: "Manual import" });
    revalidatePath("/grades", "layout");
    return {
      ok: true,
      message: r.kind === "grades" ? `Read ${r.updated} semesters from your grade report.` : `Updated ${r.updated} courses from your ${r.kind} page.`,
    };
  } catch (err) {
    return { ok: false, message: errorMessage(err) };
  }
}

export async function makePlan(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  try {
    const r = await buildPlan(user.email, form.get("calendar") === "1");
    revalidatePath("/grades");
    revalidatePath("/today");
    return { ok: true, message: `${r.blocks} study blocks planned. ${r.top} first.` };
  } catch (err) {
    return { ok: false, message: errorMessage(err) };
  }
}

export async function remindAttendance(): Promise<ActionResult> {
  const user = await requireUser();
  try {
    const r = await syncAttendanceReminders(user.email);
    revalidatePath("/grades/attendance");
    const n = r.added.length + r.kept.length;
    return {
      ok: true,
      message: n
        ? `${n} reminder${n === 1 ? "" : "s"} on your calendar for ${fmt(r.at, "EEE d MMM, h:mm a")}${r.removed.length ? `, ${r.removed.length} removed` : ""}.`
        : r.removed.length
          ? `Removed ${r.removed.length} reminder${r.removed.length === 1 ? "" : "s"}: all subjects are safe.`
          : "Nothing at risk, so no reminders needed.",
    };
  } catch (err) {
    return { ok: false, message: errorMessage(err) };
  }
}
