import "server-only";
import { z } from "zod";
import { and, eq, ne, or } from "drizzle-orm";
import { XMLParser } from "fast-xml-parser";
import { db, profiles, connections, users, type Taste, type Links } from "@/db";
import { extract } from "@/lib/llm";
import { logRun } from "./log";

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

const DEMO: { name: string; program: string; semester: number; bio: string; taste: Taste; links: Links }[] = [
  {
    name: "Ayesha Khan", program: "BS Computer Science", semester: 5, bio: "Runs the F-9 park loop on Sundays. Will talk about A24 films for hours.",
    taste: { music: ["Radiohead", "Arctic Monkeys", "Hasan Raheem", "indie rock"], films: ["Past Lives", "Aftersun", "Everything Everywhere All at Once", "Joyland"], books: ["Norwegian Wood", "The Midnight Library"], sports: ["running", "badminton"], hobbies: ["photography", "journaling"] },
    links: { letterboxd: "https://letterboxd.com/", spotify: "https://open.spotify.com/", instagram: "https://instagram.com/" },
  },
  {
    name: "Hamza Siddiqui", program: "BS Software Engineering", semester: 5, bio: "Cricket on weekends, lo-fi while coding, always up for chai at the cafeteria.",
    taste: { music: ["Atif Aslam", "Ali Sethi", "Talha Anjum", "lo-fi"], films: ["Interstellar", "The Dark Knight", "Oppenheimer"], books: ["Atomic Habits"], sports: ["cricket", "football"], hobbies: ["gaming", "chess"] },
    links: { spotify: "https://open.spotify.com/", instagram: "https://instagram.com/" },
  },
  {
    name: "Zainab Malik", program: "BS Artificial Intelligence", semester: 3, bio: "Reading my way through Murakami. Cycling when the weather allows.",
    taste: { music: ["Radiohead", "Mitski", "Phoebe Bridgers", "indie rock"], films: ["Past Lives", "Lady Bird", "Aftersun", "Perfect Days"], books: ["Norwegian Wood", "Kafka on the Shore", "Pachinko"], sports: ["cycling", "running"], hobbies: ["film photography", "journaling", "photography"] },
    links: { letterboxd: "https://letterboxd.com/", goodreads: "https://goodreads.com/", strava: "https://strava.com/" },
  },
  {
    name: "Usman Tariq", program: "BS Cyber Security", semester: 7, bio: "CTFs, gym at 6am, and too many anime episodes.",
    taste: { music: ["The Weeknd", "Kendrick Lamar", "hip hop"], films: ["Dune: Part Two", "Spider-Man: Across the Spider-Verse", "Oppenheimer"], books: ["Dune"], sports: ["gym", "football"], hobbies: ["anime", "ctf", "gaming"] },
    links: { instagram: "https://instagram.com/" },
  },
  {
    name: "Mahnoor Ali", program: "BS Computer Science", semester: 5, bio: "Coke Studio on repeat. Looking for people to go hiking at Trail 5.",
    taste: { music: ["Ali Sethi", "Hasan Raheem", "Abdul Hannan", "Coke Studio"], films: ["Joyland", "Past Lives", "La La Land"], books: ["The Alchemist", "Pachinko"], sports: ["hiking", "badminton"], hobbies: ["painting", "baking"] },
    links: { spotify: "https://open.spotify.com/", letterboxd: "https://letterboxd.com/" },
  },
  {
    name: "Bilal Ahmed", program: "BS Data Science", semester: 3, bio: "Formula 1 and football. Strava says I ran 400 km this year.",
    taste: { music: ["Coldplay", "Arctic Monkeys", "Imagine Dragons"], films: ["Rush", "Ford v Ferrari", "Interstellar"], books: ["Shoe Dog", "Atomic Habits"], sports: ["running", "football", "formula 1"], hobbies: ["gaming", "podcasts"] },
    links: { strava: "https://strava.com/", instagram: "https://instagram.com/" },
  },
  {
    name: "Fatima Noor", program: "BS Software Engineering", semester: 7, bio: "Debate society, classic literature, and very strong opinions about biryani.",
    taste: { music: ["Nusrat Fateh Ali Khan", "Abida Parveen", "qawwali", "Lana Del Rey"], films: ["Pride & Prejudice", "Little Women", "Lady Bird"], books: ["Pride and Prejudice", "Anna Karenina", "The Secret History"], sports: ["table tennis"], hobbies: ["debating", "calligraphy", "journaling"] },
    links: { goodreads: "https://goodreads.com/", instagram: "https://instagram.com/" },
  },
  {
    name: "Ali Raza", program: "BS Computer Science", semester: 5, bio: "Guitarist in a band nobody has heard of yet. Indie everything.",
    taste: { music: ["Radiohead", "Arctic Monkeys", "Mitski", "Kaavish", "indie rock"], films: ["Whiplash", "Aftersun", "Inside Llewyn Davis"], books: ["Norwegian Wood"], sports: ["running", "swimming"], hobbies: ["guitar", "photography"] },
    links: { spotify: "https://open.spotify.com/", letterboxd: "https://letterboxd.com/" },
  },
];

/** Adds sample classmates on the user's university domain so matching can be shown on a fresh install. */
export async function seedDemo(email: string) {
  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!user) throw new Error("Unknown user");
  let added = 0;
  for (const [i, d] of DEMO.entries()) {
    const demoEmail = `demo${i + 1}@${user.domain}`;
    const res = await db
      .insert(profiles)
      .values({ userEmail: demoEmail, displayName: d.name, domain: user.domain, program: d.program, semester: d.semester, bio: d.bio, taste: d.taste, links: d.links, isDemo: true })
      .onConflictDoNothing();
    if (res.rowsAffected) added++;
  }
  return added;
}
