"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, users } from "@/db";
import { requireUser } from "@/lib/session";
import type { ActionResult } from "@/components/action-button";

export async function rotateSyncToken(): Promise<ActionResult> {
  const user = await requireUser();
  await db.update(users).set({ syncToken: crypto.randomUUID().replace(/-/g, "") }).where(eq(users.email, user.email));
  revalidatePath("/settings");
  return { ok: true, message: "New token generated. Update the extension." };
}

export async function saveTarget(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const t = Math.max(50, Math.min(100, Number(form.get("target")) || 80));
  await db.update(users).set({ targetGrade: t }).where(eq(users.email, user.email));
  revalidatePath("/grades");
  return { ok: true, message: `Target set to ${t}%.` };
}
