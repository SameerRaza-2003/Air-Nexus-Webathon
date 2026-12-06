"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, profiles, type Taste } from "@/db";
import { requireUser, type User } from "@/lib/session";
import {
  CATEGORIES,
  connect,
  emptyTaste,
  goodreadsBooks,
  letterboxdFilms,
  mergeTaste,
  seedDemo,
  tasteFromScreenshot,
  findMatches,
} from "@/agents/hamkhayal";
import { errorMessage, logRun } from "@/agents/log";
import type { ActionResult } from "@/components/action-button";

const list = (v: FormDataEntryValue | null) =>
  String(v ?? "")
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

async function upsertTaste(user: User, add: Partial<Taste>, replace = false) {
  const existing = await db.query.profiles.findFirst({ where: eq(profiles.userEmail, user.email) });
  const taste = replace ? mergeTaste(emptyTaste(), add) : mergeTaste(existing?.taste ?? emptyTaste(), add);
  if (existing) await db.update(profiles).set({ taste, updatedAt: Date.now() }).where(eq(profiles.userEmail, user.email));
  else await db.insert(profiles).values({ userEmail: user.email, displayName: user.name, domain: user.domain, taste });
  return taste;
}

export async function saveProfile(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const taste = Object.fromEntries(CATEGORIES.map((c) => [c, list(form.get(c))])) as Taste;
  await upsertTaste(user, taste, true);
  await db
    .update(profiles)
    .set({
      displayName: String(form.get("displayName") || user.name),
      program: String(form.get("program") || "") || null,
      semester: Number(form.get("semester")) || null,
      bio: String(form.get("bio") || "") || null,
      links: Object.fromEntries(
        ["spotify", "letterboxd", "strava", "goodreads", "instagram"]
          .map((k) => [k, String(form.get(`link_${k}`) || "").trim()])
          .filter(([, v]) => v),
      ),
    })
    .where(eq(profiles.userEmail, user.email));
  const matches = await findMatches(user.email);
  await logRun(user.email, "Hamkhayal", `Profile saved. ${matches.filter((m) => m.score >= 40).length} strong matches on campus right now.`, "safe");
  revalidatePath("/hamkhayal");
  return { ok: true, message: "Profile saved." };
}

export async function importLetterboxd(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const name = String(form.get("username") || "").trim();
  if (!name) return { ok: false, message: "Enter your Letterboxd username." };
  try {
    const films = await letterboxdFilms(name);
    await upsertTaste(user, { films });
    await logRun(user.email, "Hamkhayal", `Imported ${films.length} films you rated highly on Letterboxd.`, "note");
    revalidatePath("/hamkhayal");
    return { ok: true, message: `Imported ${films.length} films.` };
  } catch (err) {
    return { ok: false, message: errorMessage(err) };
  }
}

export async function importGoodreads(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  try {
    const books = await goodreadsBooks(String(form.get("userId") || ""));
    await upsertTaste(user, { books });
    await logRun(user.email, "Hamkhayal", `Imported ${books.length} books from your Goodreads read shelf.`, "note");
    revalidatePath("/hamkhayal");
    return { ok: true, message: `Imported ${books.length} books.` };
  } catch (err) {
    return { ok: false, message: errorMessage(err) };
  }
}

export async function importScreenshot(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const file = form.get("image");
  if (!(file instanceof File) || !file.size) return { ok: false, message: "Choose a screenshot first." };
  try {
    const taste = await tasteFromScreenshot(
      { base64: Buffer.from(await file.arrayBuffer()).toString("base64"), mediaType: file.type || "image/png" },
      String(form.get("source") || ""),
    );
    await upsertTaste(user, taste);
    const n = CATEGORIES.reduce((s, c) => s + taste[c].length, 0);
    await logRun(user.email, "Hamkhayal", `Read your ${form.get("source") || "app"} screenshot and added ${n} things you like.`, "note");
    revalidatePath("/hamkhayal");
    return { ok: true, message: `Added ${n} items from the screenshot.` };
  } catch (err) {
    return { ok: false, message: errorMessage(err) };
  }
}

export async function connectTo(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  try {
    await connect(user.email, String(form.get("to")), String(form.get("note") || ""));
    revalidatePath("/hamkhayal");
    return { ok: true, message: "Done." };
  } catch (err) {
    return { ok: false, message: errorMessage(err) };
  }
}

export async function addDemoClassmates(): Promise<ActionResult> {
  const user = await requireUser();
  const n = await seedDemo(user.email);
  revalidatePath("/hamkhayal");
  return { ok: true, message: n ? `Added ${n} sample classmates.` : "Sample classmates are already here." };
}
