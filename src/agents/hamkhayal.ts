import "server-only";
import { z } from "zod";
import { and, eq, inArray, like, ne, or } from "drizzle-orm";
import { XMLParser } from "fast-xml-parser";
import { db, profiles, connections, users, type Taste, type Links } from "@/db";
import { extract } from "@/lib/llm";
import { logRun } from "./log";
import { DEMO } from "./hamkhayal-demo";

export const CATEGORIES = ["music", "films", "books", "sports", "hobbies"] as const;
export type Category = (typeof CATEGORIES)[number];
const WEIGHTS: Record<Category, number> = { music: 0.3, films: 0.25, books: 0.15, sports: 0.15, hobbies: 0.15 };

export const emptyTaste = (): Taste => ({ music: [], films: [], books: [], sports: [], hobbies: [] });

/** Normalised key for matching. Drops anything in brackets, so "Running (3 times a week)" matches "running". */
export const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .replace(/^the\s+/, "")
    .replace(/[^a-z0-9؀-ۿ]+/g, " ")
    .trim();

function dedupe(list: string[]) {
  const seen = new Set<string>();
  return list
    .map((s) => s.trim())
    .filter((s) => s && !seen.has(norm(s)) && seen.add(norm(s)))
    .slice(0, 60);
}

export function mergeTaste(a: Taste, b: Partial<Taste>): Taste {
  const out = emptyTaste();
  for (const c of CATEGORIES) out[c] = dedupe([...(a[c] ?? []), ...(b[c] ?? [])]);
  return out;
}

const xml = new XMLParser({ ignoreAttributes: true });

async function rss(url: string) {
  const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 SaathiBot" }, cache: "no-store" });
  if (!res.ok) throw new Error(`${new URL(url).hostname} returned ${res.status}`);
  const doc = xml.parse(await res.text());
  const items = doc?.rss?.channel?.item;
  return (Array.isArray(items) ? items : items ? [items] : []) as Record<string, unknown>[];
}

/** Films the user logged and rated 3.5★ or higher (or did not rate) on Letterboxd. */
export async function letterboxdFilms(username: string) {
  const items = await rss(`https://letterboxd.com/${encodeURIComponent(username.trim().replace(/^@/, ""))}/rss/`);
  return items
    .filter((i) => i["letterboxd:filmTitle"])
    .filter((i) => {
      const r = Number(i["letterboxd:memberRating"]);
      return !Number.isFinite(r) || r >= 3.5;
    })
    .map((i) => String(i["letterboxd:filmTitle"]));
}

export async function goodreadsBooks(userId: string) {
  const id = userId.trim().match(/\d+/)?.[0];
  if (!id) throw new Error("Use the number in your Goodreads profile URL.");
  const items = await rss(`https://www.goodreads.com/review/list_rss/${id}?shelf=read`);
  return items.map((i) => String(i.title)).filter(Boolean);
}

const screenshotSchema = z.object({
  music: z.array(z.string()).describe("Artists or bands, then up to 3 genres"),
  films: z.array(z.string()).describe("Film or TV titles"),
  books: z.array(z.string()).describe("Book titles"),
  sports: z.array(z.string()).describe("Sports or activity types, e.g. running, cricket, cycling"),
  hobbies: z.array(z.string()),
});

export async function tasteFromScreenshot(image: { base64: string; mediaType: string }, hint: string) {
  return extract({
    schema: screenshotSchema,
    system:
      "You read screenshots from Spotify (Wrapped, top artists, playlists), Letterboxd, Goodreads, Strava or similar apps and list what the person likes. Use names exactly as shown. Leave a list empty when the screenshot has nothing for it.",
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: `This screenshot is from: ${hint || "unknown app"}` },
          { type: "file", mediaType: image.mediaType, data: image.base64 },
        ],
      },
    ],
  });
}

export type Match = {
  email: string;
  name: string;
  program: string | null;
  semester: number | null;
  bio: string | null;
  isDemo: boolean;
  score: number;
  shared: Partial<Record<Category, string[]>>;
  status: "none" | "sent" | "received" | "connected";
  links: Links;
  /** The note on the request between you (theirs if they asked, yours if you did). */
  note: string | null;
  /** When the request was made, if there is one. */
  since: number | null;
};

export function similarity(a: Taste, b: Taste) {
  let score = 0;
  let weight = 0;
  const shared: Partial<Record<Category, string[]>> = {};
  for (const c of CATEGORIES) {
    const A = new Map(a[c].map((x) => [norm(x), x]));
    const B = new Set(b[c].map(norm));
    if (!A.size || !B.size) continue;
    const common = [...A.keys()].filter((k) => B.has(k));
    weight += WEIGHTS[c];
    score += WEIGHTS[c] * Math.min(1, common.length / Math.min(A.size, B.size, 5));
    if (common.length) shared[c] = common.map((k) => A.get(k)!);
  }
  return { score: weight ? Math.round((score / weight) * 100 * Math.min(1, weight / 0.55)) : 0, shared };
}

export async function findMatches(email: string): Promise<Match[]> {
  const me = await db.query.profiles.findFirst({ where: eq(profiles.userEmail, email) });
  if (!me) return [];
  const [others, edges] = await Promise.all([
    db.query.profiles.findMany({ where: and(eq(profiles.domain, me.domain), ne(profiles.userEmail, email)) }),
    db.query.connections.findMany({ where: or(eq(connections.from, email), eq(connections.to, email)) }),
  ]);
  return others
    .map((o) => {
      const { score, shared } = similarity(me.taste, o.taste);
      const out = edges.find((e) => e.from === email && e.to === o.userEmail);
      const inc = edges.find((e) => e.to === email && e.from === o.userEmail);
      const status: Match["status"] =
        out?.status === "accepted" || inc?.status === "accepted" ? "connected" : out ? "sent" : inc ? "received" : "none";
      return {
        email: o.userEmail,
        name: o.displayName,
        program: o.program,
        semester: o.semester,
        bio: o.bio,
        isDemo: o.isDemo,
        score,
        shared,
        status,
        links: status === "connected" ? o.links : {},
        note: inc?.note || out?.note || null,
        since: inc?.createdAt ?? out?.createdAt ?? null,
      };
    })
    .filter((m) => m.score > 0 || m.status !== "none")
    .sort((a, b) => b.score - a.score);
}

export async function connect(email: string, to: string, note: string) {
  const target = await db.query.profiles.findFirst({ where: eq(profiles.userEmail, to) });
  if (!target) throw new Error("That profile no longer exists");
  const incoming = await db.query.connections.findFirst({ where: and(eq(connections.from, to), eq(connections.to, email)) });
  if (incoming) {
    await db.update(connections).set({ status: "accepted" }).where(and(eq(connections.from, to), eq(connections.to, email)));
  } else {
    await db
      .insert(connections)
      .values({ from: email, to, note, status: target.isDemo ? "accepted" : "pending" })
      .onConflictDoNothing();
  }
  await logRun(email, "Hamkhayal", `Connection ${incoming || target.isDemo ? "made" : "request sent"} with ${target.displayName}.`, "safe");
}

const demoEmail = (i: number, domain: string) => `demo${i + 1}@${domain}`;

/**
 * Adds (or refreshes) the sample classmates on the user's university domain, and has a few of them
 * send the user a connection request. Safe to call repeatedly.
 */
export async function seedDemo(email: string) {
  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!user) throw new Error("Unknown user");
  let added = 0;
  for (const [i, d] of DEMO.entries()) {
    const values = { displayName: d.name, program: d.program, semester: d.semester, bio: d.bio, taste: d.taste, links: d.links };
    const existing = await db.query.profiles.findFirst({ where: eq(profiles.userEmail, demoEmail(i, user.domain)) });
    if (existing && !existing.isDemo) continue;
    if (existing) await db.update(profiles).set(values).where(eq(profiles.userEmail, existing.userEmail));
    else {
      await db.insert(profiles).values({ userEmail: demoEmail(i, user.domain), domain: user.domain, isDemo: true, ...values });
      added++;
    }
  }
  for (const [i, d] of DEMO.entries()) {
    if (!d.requestNote) continue;
    const from = demoEmail(i, user.domain);
    const any = await db.query.connections.findFirst({
      where: or(and(eq(connections.from, from), eq(connections.to, email)), and(eq(connections.from, email), eq(connections.to, from))),
    });
    if (!any) await db.insert(connections).values({ from, to: email, note: d.requestNote, status: "pending" });
  }
  return added;
}

/** True when this user has not met the sample classmates yet (no sample profiles, or no requests from them). */
export async function needsDemo(email: string, domain: string) {
  const demos = await db.query.profiles.findMany({
    where: and(eq(profiles.domain, domain), eq(profiles.isDemo, true)),
    columns: { userEmail: true },
  });
  if (demos.length < DEMO.length) return true;
  const edge = await db.query.connections.findFirst({
    where: or(
      and(eq(connections.to, email), inArray(connections.from, demos.map((d) => d.userEmail))),
      and(eq(connections.from, email), like(connections.to, `demo%@${domain}`)),
    ),
  });
  return !edge;
}
