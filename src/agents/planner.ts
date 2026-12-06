import "server-only";
import { and, asc, eq, gte, ne } from "drizzle-orm";
import { db, courses, deadlines, studyBlocks, users } from "@/db";
import { busyIntervals, upsertEvent, deleteEvent } from "@/lib/google/calendar";
import { fmt, daysUntil } from "@/lib/time";
import { logRun } from "./log";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export type Priority = {
  code: string;
  title: string;
  creditHours: number;
  percent: number | null;
  attendance: number | null;
  grade: string | null;
  score: number;
  hours: number;
  next?: { title: string; kind: string; dueAt: number };
  neededOnRemaining: number | null;
  reasons: string[];
};

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);

function matches(courseName: string, code: string, title: string) {
  const n = courseName.toLowerCase();
  if (n.includes(code.toLowerCase())) return true;
  const tw = words(title);
  const hits = tw.filter((w) => n.includes(w)).length;
  return tw.length > 0 && hits / tw.length >= 0.5;
}

export async function priorities(email: string): Promise<Priority[]> {
  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  const target = user?.targetGrade ?? 80;
  const [list, due] = await Promise.all([
    db.query.courses.findMany({ where: eq(courses.userEmail, email) }),
    db.query.deadlines.findMany({
      where: and(eq(deadlines.userEmail, email), ne(deadlines.state, "submitted"), gte(deadlines.dueAt, Date.now())),
      orderBy: asc(deadlines.dueAt),
    }),
  ]);

  const out = list.map((c) => {
    const next = due.find((d) => matches(d.courseName, c.code, c.title));
    const pct = c.percent;
    const weakness = pct == null ? 0.45 : Math.max(0.05, (100 - pct) / 100);
    const days = next ? Math.max(0, daysUntil(next.dueAt)) : null;
    const urgency = days == null ? 1 : 1 + (next!.kind === "exam" ? 3 : next!.kind === "quiz" ? 2 : 1.2) / (1 + days);
    const attRisk = c.attendance != null && c.attendance < 80 ? 1.25 : 1;
    const score = weakness * c.creditHours * urgency * attRisk;

    const gradedWeight = c.assessments.filter((a) => a.obtained != null && a.weight).reduce((s, a) => s + (a.weight ?? 0), 0);
    const earned = c.assessments
      .filter((a) => a.obtained != null && a.weight)
      .reduce((s, a) => s + (a.obtained! / a.total) * (a.weight ?? 0), 0);
    const remaining = 100 - gradedWeight;
    const neededOnRemaining = gradedWeight > 0 && remaining > 0 ? ((target - earned) / remaining) * 100 : null;

    const reasons: string[] = [];
    if (pct != null) reasons.push(`${pct.toFixed(0)}% so far`);
    else reasons.push("no marks synced yet");
    reasons.push(`${c.creditHours} credit hours`);
    if (next) reasons.push(`${next.kind} ${days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`}`);
    if (c.attendance != null && c.attendance < 80) reasons.push(`attendance ${c.attendance.toFixed(0)}%`);
    if (neededOnRemaining != null && neededOnRemaining > 0)
      reasons.push(`needs ${Math.min(neededOnRemaining, 999).toFixed(0)}% on what's left for ${target}%`);

    return {
      code: c.code,
      title: c.title,
      creditHours: c.creditHours,
      percent: pct,
      attendance: c.attendance,
      grade: c.grade,
      score,
      hours: 0,
      next: next ? { title: next.title, kind: next.kind, dueAt: next.dueAt } : undefined,
      neededOnRemaining,
      reasons,
    } satisfies Priority;
  });

  out.sort((a, b) => b.score - a.score);
  const total = out.reduce((s, p) => s + p.score, 0) || 1;
  const budget = 14; // study hours for the coming week
  for (const p of out) p.hours = Math.max(1, Math.round(((p.score / total) * budget) * 2) / 2);
  return out;
}

/** Finds free 90/60-minute slots over the next 7 days between 9am and 10pm PKT. */
function freeSlots(busy: [number, number][], from: number) {
  const slots: [number, number][] = [];
  for (let d = 0; d < 7; d++) {
    const dayStr = fmt(from + d * DAY, "yyyy-MM-dd");
    for (const [h, m, len] of [
      [9, 0, 90],
      [11, 0, 90],
      [14, 30, 90],
      [17, 0, 90],
      [20, 0, 90],
    ] as const) {
      const start = Date.parse(`${dayStr}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00+05:00`);
      const end = start + len * 60_000;
      if (start < from + HOUR) continue;
      if (busy.some(([s, e]) => s < end && e > start)) continue;
      slots.push([start, end]);
    }
  }
  return slots;
}

export async function buildPlan(email: string, pushToCalendar: boolean) {
  const ranked = await priorities(email);
  if (!ranked.length) throw new Error("Sync your marks from the portal first.");

  let busy: [number, number][] = [];
  try {
    busy = await busyIntervals(email, Date.now(), Date.now() + 7 * DAY);
  } catch {
    busy = [];
  }
  const slots = freeSlots(busy, Date.now());

  const old = await db.query.studyBlocks.findMany({ where: eq(studyBlocks.userEmail, email) });
  for (const b of old) if (b.calendarEventId) await deleteEvent(email, b.calendarEventId).catch(() => {});
  await db.delete(studyBlocks).where(eq(studyBlocks.userEmail, email));

  // Hand out slots round-robin by priority until each course's hours are used.
  const remaining = new Map(ranked.map((p) => [p.code, p.hours]));
  const blocks: { course: (typeof ranked)[number]; start: number; end: number }[] = [];
  let i = 0;
  for (const slot of slots) {
    const open = ranked.filter((p) => (remaining.get(p.code) ?? 0) > 0);
    if (!open.length) break;
    // Before an exam/quiz, the course with the nearest assessment gets the slot.
    const soon = open.find((p) => p.next && p.next.dueAt > slot[1] && p.next.dueAt - slot[1] < 2 * DAY && (p.next.kind === "exam" || p.next.kind === "quiz"));
    const course = soon ?? open[i++ % open.length];
    blocks.push({ course, start: slot[0], end: slot[1] });
    remaining.set(course.code, (remaining.get(course.code) ?? 0) - 1.5);
  }

  for (const b of blocks) {
    const id = `sb_${crypto.randomUUID()}`;
    const reason = b.course.reasons.slice(0, 3).join(" · ");
    let calendarEventId: string | null = null;
    if (pushToCalendar) {
      calendarEventId = await upsertEvent(email, {
        janusId: id,
        summary: `Study · ${b.course.title}`,
        description: `Planned by Saathi: ${reason}`,
        start: b.start,
        end: b.end,
        colorId: "10",
        reminders: [10],
      });
    }
    await db.insert(studyBlocks).values({
      id,
      userEmail: email,
      courseCode: b.course.code,
      courseTitle: b.course.title,
      start: b.start,
      end: b.end,
      reason,
      calendarEventId,
    });
  }

  const top = ranked[0];
  await logRun(
    email,
    "Planner",
    `Ranked ${ranked.length} subjects. ${top.title} comes first (${top.reasons.slice(0, 3).join(", ")}). Planned ${blocks.length} study blocks${pushToCalendar ? " on your calendar" : ""} in free time this week.`,
    "watch",
  );
  return { blocks: blocks.length, top: top.title };
}
