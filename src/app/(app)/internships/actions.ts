"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db, internships, users } from "@/db";
import { requireUser } from "@/lib/session";
import { runInternshipAgent, saveCv, sendApplication } from "@/agents/internships";
import { errorMessage, logRun } from "@/agents/log";
import type { ActionResult } from "@/components/action-button";

export async function uploadCv(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const file = form.get("cv");
  if (!(file instanceof File) || !file.size) return { ok: false, message: "Choose a PDF." };
  if (file.type && file.type !== "application/pdf") return { ok: false, message: "Your CV needs to be a PDF." };
  try {
    await saveCv(user.email, file);
    revalidatePath("/internships");
    return { ok: true, message: "CV saved." };
  } catch (err) {
    return { ok: false, message: errorMessage(err) };
  }
}

export async function scanInbox(): Promise<ActionResult> {
  const user = await requireUser();
  try {
    const r = await runInternshipAgent(user.email);
    revalidatePath("/internships");
    return { ok: true, message: `${r.scanned} new emails read, ${r.found} internships, ${r.applied} applied.` };
  } catch (err) {
    await logRun(user.email, "Internships", `Inbox scan failed: ${errorMessage(err)}`, "urgent");
    return { ok: false, message: errorMessage(err) };
  }
}

export async function approveAndSend(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const id = String(form.get("id"));
  const subject = String(form.get("subject") ?? "").trim();
  const body = String(form.get("body") ?? "").trim();
  if (subject && body) {
    await db
      .update(internships)
      .set({ draftSubject: subject, draftBody: body })
      .where(and(eq(internships.id, id), eq(internships.userEmail, user.email)));
  }
  try {
    await sendApplication(user.email, id);
    revalidatePath("/internships");
    return { ok: true, message: "Sent with your CV attached." };
  } catch (err) {
    return { ok: false, message: errorMessage(err) };
  }
}

export async function skipListing(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  await db
    .update(internships)
    .set({ status: "skipped" })
    .where(and(eq(internships.id, String(form.get("id"))), eq(internships.userEmail, user.email)));
  revalidatePath("/internships");
  return { ok: true, message: "Skipped." };
}

export async function saveAutopilot(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const on = form.get("autopilot") === "on";
  const threshold = Math.max(40, Math.min(95, Number(form.get("threshold")) || 70));
  await db.update(users).set({ autopilot: on, autopilotThreshold: threshold }).where(eq(users.email, user.email));
  await logRun(
    user.email,
    "Internships",
    on ? `Autopilot on: will apply by itself when a CV-by-email listing matches ${threshold}% or more.` : "Autopilot off: every application waits for your approval.",
    on ? "watch" : "plain",
  );
  revalidatePath("/internships");
  return { ok: true, message: on ? `Autopilot on at ${threshold}%.` : "Autopilot off." };
}
