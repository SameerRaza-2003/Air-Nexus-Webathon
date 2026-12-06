import type { Taste } from "@/db";

export type Community = {
  id: string;
  name: string;
  kind: "Society" | "Club";
  blurb: string;
  meets: string;
  /** Words that, found in any profile item, mean the student would likely fit. */
  keywords: string[];
  /** A full category (e.g. films) counts when the student lists at least 3 things in it. */
  category?: keyof Taste;
  /** Degree programmes that fit, matched against the profile's program. */
  programs?: RegExp;
};

/**
 * Sample campus communities. Replace with your university's real list of societies.
 * Shown with a "sample" label in the UI.
 */
export const COMMUNITIES: Community[] = [
  { id: "film", name: "Film & Cinema Society", kind: "Society", blurb: "Weekly screenings in the auditorium and a short-film festival every spring.", meets: "Thursdays, 5 pm", category: "films", keywords: ["film photography", "cinema", "letterboxd", "a24", "filmmaking"] },
  { id: "music", name: "Music Society", kind: "Society", blurb: "Jam sessions, open mics and the annual Battle of the Bands.", meets: "Tuesdays and Fridays, 4 pm", category: "music", keywords: ["guitar", "singing", "qawwali", "band", "rap", "coke studio", "piano"] },
  { id: "books", name: "Literary & Book Club", kind: "Club", blurb: "A book a month, Urdu and English, plus a creative writing circle.", meets: "Every other Wednesday", category: "books", keywords: ["reading", "writing", "bookstagram", "poetry", "urdu poetry", "journaling"] },
  { id: "debate", name: "Debating & MUN Society", kind: "Society", blurb: "Parliamentary debating, Model UN delegations and public speaking drills.", meets: "Mondays, 4:30 pm", keywords: ["debating", "debate", "public speaking", "mun"] },
  { id: "outdoors", name: "Running & Adventure Club", kind: "Club", blurb: "Group runs on campus, Margalla trail hikes and weekend cycling rides.", meets: "Saturday mornings", keywords: ["running", "hiking", "cycling", "walking", "trail"] },
  { id: "fitness", name: "Fitness & Strength Club", kind: "Club", blurb: "Coached gym sessions, powerlifting meets and calisthenics in the park.", meets: "Daily, 7 am", keywords: ["gym", "powerlifting", "calisthenics", "crossfit", "boxing", "yoga", "martial arts"] },
  { id: "sports", name: "Sports Society", kind: "Society", blurb: "Inter-department cricket, football, basketball and racket sports leagues.", meets: "Weekday evenings", keywords: ["cricket", "football", "basketball", "badminton", "tennis", "table tennis", "squash", "swimming"] },
  { id: "ai", name: "AI & Data Science Society", kind: "Society", blurb: "Paper reading groups, Kaggle teams and an annual AI hackathon.", meets: "Wednesdays, 3 pm", programs: /artificial intelligence|\bai\b|data science/i, keywords: ["machine learning", "kaggle", "data viz", "llm", "deep learning", "data"] },
  { id: "cyber", name: "Cyber Security Club", kind: "Club", blurb: "CTF practice nights, bug bounty workshops and security talks.", meets: "Fridays, 5 pm", programs: /cyber|security/i, keywords: ["ctf", "linux", "hacking", "bug bounty", "security"] },
  { id: "dev", name: "Developers & Competitive Programming Club", kind: "Club", blurb: "Weekly contests, open-source sprints and interview prep.", meets: "Sundays, 2 pm", programs: /computer science|software/i, keywords: ["competitive programming", "open source", "coding", "mechanical keyboards", "programming"] },
  { id: "robotics", name: "Robotics & Astronomy Society", kind: "Society", blurb: "Build nights in the robotics lab and telescope evenings on the roof.", meets: "Thursdays, 6 pm", keywords: ["robotics", "astronomy", "electronics", "space"] },
  { id: "photo", name: "Photography & Media Society", kind: "Society", blurb: "Photo walks around Islamabad, campus event coverage and editing workshops.", meets: "Weekends", keywords: ["photography", "film photography", "video", "editing"] },
  { id: "arts", name: "Arts & Calligraphy Society", kind: "Society", blurb: "Painting, sketching and calligraphy sessions with an end-of-year exhibition.", meets: "Tuesdays, 3 pm", keywords: ["painting", "sketching", "calligraphy", "art", "drawing"] },
  { id: "gaming", name: "Gaming & Esports Society", kind: "Society", blurb: "Campus tournaments, inter-university esports and anime nights.", meets: "Friday nights", keywords: ["gaming", "anime", "esports", "chess"] },
  { id: "business", name: "Entrepreneurship & Finance Society", kind: "Society", blurb: "Startup pitch nights, investing workshops and founder talks.", meets: "Every other Monday", keywords: ["investing", "podcasts", "finance", "startup", "rich dad poor dad", "the psychology of money", "shoe dog"] },
  { id: "food", name: "Culinary Club", kind: "Club", blurb: "Bake sales, cook-offs and a food stall at every campus fair.", meets: "Monthly", keywords: ["baking", "cooking", "food"] },
];

export type CommunityFit = { community: Community; score: number; reasons: string[] };

const norm = (s: string) => s.toLowerCase().replace(/\([^)]*\)/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const hasWord = (item: string, kw: string) => ` ${norm(item)} `.includes(` ${norm(kw)} `);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** How well a student fits a community, with the reasons in plain words. 0 means no fit. */
export function fit(c: Community, taste: Taste, program: string | null): CommunityFit {
  const items = Object.values(taste).flat();
  const hits = [...new Set(items.filter((it) => c.keywords.some((kw) => hasWord(it, kw))))];
  const reasons: string[] = [];
  let score = 0;

  if (hits.length) {
    score += Math.min(60, hits.length * 30);
    reasons.push(`You listed ${hits.slice(0, 3).join(", ")}`);
  }
  if (c.category) {
    const n = taste[c.category].length;
    if (n >= 3) {
      score += Math.min(40, n * 6);
      reasons.push(`${plural(n, c.category === "music" ? "artist" : c.category === "films" ? "film" : c.category === "books" ? "book" : "item")} on your profile`);
    }
  }
  if (c.programs && program && c.programs.test(program)) {
    score += 30;
    reasons.push(`Popular with ${program} students`);
  }
  return { community: c, score: Math.min(100, score), reasons };
}

export function suggestCommunities(taste: Taste, program: string | null) {
  return COMMUNITIES.map((c) => fit(c, taste, program))
    .filter((f) => f.score > 0)
    .sort((a, b) => b.score - a.score);
}
