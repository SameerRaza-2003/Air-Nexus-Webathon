"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db, profiles, communityInterests, type Links, type Taste } from "@/db";
import { COMMUNITIES } from "@/agents/communities";
import { requireUser, type User } from "@/lib/session";
import {
  CATEGORIES,
  connect,
  emptyTaste,
  goodreadsBooks,
  letterboxdFilms,
  mergeTaste,
  norm,
  seedDemo,
  tasteFromScreenshot,
  findMatches,
  type Category,
} from "@/agents/hamkhayal";
import { errorMessage, logRun } from "@/agents/log";
import { ACTIVITIES, FREQUENCIES, MAX_ACTIVITIES, TOP_N, formatActivity } from "@/lib/taste-sources";
import type { ActionResult } from "@/components/action-button";

const list = (v: FormDataEntryValue | null) =>
  String(v ?? "")
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

/** Loads the profile (creating it if needed), applies `change`, saves taste and links. */
async function editProfile(user: User, change: (taste: Taste, links: Links) => { taste?: Taste; links?: Links }) {
  const existing = await db.query.profiles.findFirst({ where: eq(profiles.userEmail, user.email) });
  const next = change(existing?.taste ?? emptyTaste(), existing?.links ?? {});
  const taste = next.taste ?? existing?.taste ?? emptyTaste();
  const links = next.links ?? existing?.links ?? {};
  if (existing) await db.update(profiles).set({ taste, links, updatedAt: Date.now() }).where(eq(profiles.userEmail, user.email));
  else await db.insert(profiles).values({ userEmail: user.email, displayName: user.name, domain: user.domain, taste, links });
  return taste;
}

const addTaste = (user: User, add: Partial<Taste>, link?: [keyof Links, string]) =>
  editProfile(user, (taste, links) => ({
    taste: mergeTaste(taste, add),
    links: link ? { ...links, [link[0]]: link[1] } : links,
  }));

/**
 * Puts `items` at the front of a category. Anything in `previous` (what the form showed before)
 * that is no longer in `items` is removed, so clearing a slot really removes it.
 */
function replaceTop(current: string[], items: string[], previous: string[], sameKey: (s: string) => string = norm) {
  const drop = new Set([...previous, ...items].map(sameKey));
  return [...items, ...current.filter((s) => !drop.has(sameKey(s)))];
}

function profileUrl(raw: string, host: string) {
  const v = raw.trim();
  if (!v) return "";
  const url = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(url);
    return u.hostname.endsWith(host) ? u.toString() : null;
  } catch {
    return null;
  }
}

async function readScreenshot(form: FormData, hint: string) {
  const file = form.get("image");
  if (!(file instanceof File) || !file.size) return null;
  return tasteFromScreenshot({ base64: Buffer.from(await file.arrayBuffer()).toString("base64"), mediaType: file.type || "image/png" }, hint);
}

const count = (t: Partial<Taste>) => CATEGORIES.reduce((s, c) => s + (t[c]?.length ?? 0), 0);

function done(message: string): ActionResult {
  revalidatePath("/hamkhayal", "layout");
  return { ok: true, message };
}

export async function saveProfile(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const taste = Object.fromEntries(CATEGORIES.map((c) => [c, list(form.get(c))])) as Taste;
  const instagram = String(form.get("link_instagram") || "").trim();
  await editProfile(user, (_t, links) => {
    const rest = { ...links };
    delete rest.instagram;
    return { taste: mergeTaste(emptyTaste(), taste), links: instagram ? { ...rest, instagram } : rest };
  });
  await db
    .update(profiles)
    .set({
      displayName: String(form.get("displayName") || user.name),
      program: String(form.get("program") || "") || null,
      semester: Number(form.get("semester")) || null,
      bio: String(form.get("bio") || "") || null,
    })
    .where(eq(profiles.userEmail, user.email));
  const matches = await findMatches(user.email);
  await logRun(user.email, "Hamkhayal", `Profile saved. ${matches.filter((m) => m.score >= 40).length} strong matches on campus right now.`, "safe");
  return done("Profile saved.");
}

/* ---------- Connect an account ---------- */

export async function connectLetterboxd(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const name = String(form.get("username") || "")
    .trim()
    .replace(/^https?:\/\/(www\.)?letterboxd\.com\//i, "")
    .replace(/^@/, "")
    .split("/")[0];
  if (!name) return { ok: false, message: "Enter your Letterboxd username." };
  try {
    const films = await letterboxdFilms(name);
    await addTaste(user, { films }, ["letterboxd", `https://letterboxd.com/${name}/`]);
    await logRun(user.email, "Hamkhayal", `Connected Letterboxd and imported ${films.length} films you rated highly.`, "note");
    return done(`Connected. Imported ${films.length} films.`);
  } catch (err) {
    return { ok: false, message: errorMessage(err) };
  }
}

export async function connectGoodreads(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const raw = String(form.get("userId") || "");
  try {
    const books = await goodreadsBooks(raw);
    const id = raw.match(/\d+/)![0];
    await addTaste(user, { books }, ["goodreads", `https://www.goodreads.com/user/show/${id}`]);
    await logRun(user.email, "Hamkhayal", `Connected Goodreads and imported ${books.length} books from your read shelf.`, "note");
    return done(`Connected. Imported ${books.length} books.`);
  } catch (err) {
    return { ok: false, message: errorMessage(err) };
  }
}

/** Spotify and Strava: profile link and/or a screenshot (Wrapped, Strava profile or activity summary). */
async function connectWithScreenshot(form: FormData, app: "spotify" | "strava", host: string, hint: string): Promise<ActionResult> {
  const user = await requireUser();
  const url = profileUrl(String(form.get("url") || ""), host);
  if (url === null) return { ok: false, message: `That doesn't look like a ${host} link.` };
  const hasImage = form.get("image") instanceof File && (form.get("image") as File).size > 0;
  if (!url && !hasImage) return { ok: false, message: `Paste your profile link, upload a screenshot, or both.` };
  try {
    const taste = (await readScreenshot(form, hint)) ?? {};
    await addTaste(user, taste, url ? [app, url] : undefined);
    const n = count(taste);
    const label = app === "spotify" ? "Spotify" : "Strava";
    await logRun(user.email, "Hamkhayal", [url && `Linked your ${label} profile.`, hasImage && `Read your ${hint} screenshot and added ${n} things you like.`].filter(Boolean).join(" "), "note");
    return done([url && "Profile linked.", hasImage && `Added ${n} items from the screenshot.`].filter(Boolean).join(" "));
  } catch (err) {
    return { ok: false, message: errorMessage(err) };
  }
}

export async function connectSpotify(_: ActionResult, form: FormData) {
  return connectWithScreenshot(form, "spotify", "spotify.com", "Spotify Wrapped");
}

export async function connectStrava(_: ActionResult, form: FormData) {
  return connectWithScreenshot(form, "strava", "strava.com", "Strava");
}

export async function disconnectApp(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const app = String(form.get("app")) as keyof Links;
  await editProfile(user, (_t, links) => {
    const rest = { ...links };
    delete rest[app];
    return { links: rest };
  });
  return done("Disconnected. What you imported stays on your profile.");
}

/* ---------- Type it in ---------- */

const TOP_CATEGORY: Record<string, { category: Category; noun: string }> = {
  spotify: { category: "music", noun: "artists" },
  letterboxd: { category: "films", noun: "films" },
  goodreads: { category: "books", noun: "books" },
};

const prevList = (form: FormData) => {
  try {
    const v = JSON.parse(String(form.get("previous") || "[]"));
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
};

export async function saveTopFive(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const target = TOP_CATEGORY[String(form.get("app"))];
  if (!target) return { ok: false, message: "Unknown app." };
  const items = Array.from({ length: TOP_N }, (_, i) => String(form.get(`item_${i}`) || "").trim()).filter(Boolean);
  await editProfile(user, (taste) => ({
    taste: mergeTaste(emptyTaste(), { ...taste, [target.category]: replaceTop(taste[target.category], items, prevList(form)) }),
  }));
  await logRun(user.email, "Hamkhayal", `Updated your top ${target.noun}: ${items.join(", ") || "cleared"}.`, "note");
  return done(items.length ? `Saved your top ${items.length} ${target.noun}.` : `Cleared your top ${target.noun}.`);
}

export async function saveActivities(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const entries: string[] = [];
  for (let i = 0; i < MAX_ACTIVITIES; i++) {
    const activity = String(form.get(`activity_${i}`) || "");
    const frequency = String(form.get(`frequency_${i}`) || "");
    if (!ACTIVITIES.includes(activity as (typeof ACTIVITIES)[number])) continue;
    entries.push(formatActivity(activity, FREQUENCIES.includes(frequency as (typeof FREQUENCIES)[number]) ? frequency : ""));
  }
  await editProfile(user, (taste) => ({
    taste: mergeTaste(emptyTaste(), { ...taste, sports: replaceTop(taste.sports, entries, prevList(form)) }),
  }));
  await logRun(user.email, "Hamkhayal", entries.length ? `Your routine: ${entries.join(", ")}.` : "Cleared your activities.", "note");
  return done(entries.length ? `Saved ${entries.length} ${entries.length === 1 ? "activity" : "activities"}.` : "Activities cleared.");
}

/* ---------- Connections ---------- */

export async function connectTo(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  try {
    await connect(user.email, String(form.get("to")), String(form.get("note") || ""));
    return done("Done.");
  } catch (err) {
    return { ok: false, message: errorMessage(err) };
  }
}

export async function addDemoClassmates(): Promise<ActionResult> {
  const user = await requireUser();
  const n = await seedDemo(user.email);
  return done(n ? `Added ${n} sample classmates.` : "Sample classmates are up to date.");
}

/* ---------- Communities ---------- */

export async function toggleCommunity(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const id = String(form.get("id") || "");
  const community = COMMUNITIES.find((c) => c.id === id);
  if (!community) return { ok: false, message: "Unknown community." };
  const where = and(eq(communityInterests.userEmail, user.email), eq(communityInterests.communityId, id));
  const existing = await db.query.communityInterests.findFirst({ where });
  if (existing) {
    await db.delete(communityInterests).where(where);
    return done(`Removed ${community.name}.`);
  }
  await db.insert(communityInterests).values({ userEmail: user.email, communityId: id });
  await logRun(user.email, "Hamkhayal", `Marked ${community.name} as interested. Their next meet: ${community.meets}.`, "note");
  return done(`Added ${community.name} to your communities.`);
}
