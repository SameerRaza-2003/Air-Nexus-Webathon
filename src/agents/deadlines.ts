import "server-only";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db, deadlines, type Kind } from "@/db";
import {
  listAnnouncements,
  listCourses,
  listCourseWork,
  listMySubmissions,
  dueToEpoch,
  type Course,
} from "@/lib/google/classroom";
import { upsertEvent } from "@/lib/google/calendar";
import { extract } from "@/lib/llm";
import { logRun, errorMessage } from "./log";

const DAY = 86_400_000;

export function classify(title: string, fallback: Kind = "assignment"): Kind {
  const t = title.toLowerCase();
  if (/\b(final|mid[\s-]?term|midterm|mids|exam|sessional|viva)\b/.test(t)) return "exam";
  if (/\b(quiz|test|mcqs?)\b/.test(t)) return "quiz";
  if (/\b(project|proposal|phase|milestone|deliverable|fyp)\b/.test(t)) return "project";
  if (/\b(lab|practical)\b/.test(t)) return "lab";
  return fallback;
}

const KIND_COLOR: Record<Kind, string> = { exam: "11", quiz: "6", project: "9", lab: "2", assignment: "8" };
const KIND_REMINDERS: Record<Kind, number[]> = {
  exam: [7 * 1440, 2 * 1440, 1440, 120],
  quiz: [1440, 180, 60],
  project: [3 * 1440, 1440, 180],
  lab: [1440, 120],
  assignment: [1440, 180],
};

const announcementSchema = z.object({
  events: z
    .array(
      z.object({
        title: z.string().describe("Short title, e.g. 'Quiz 3' or 'Mid-term exam'"),
        kind: z.enum(["quiz", "exam", "assignment", "project", "lab"]),
        when: z.string().describe("ISO 8601 datetime in Asia/Karachi (+05:00). Use 09:00 if only a date is given."),
        evidence: z.string().describe("The exact phrase from the announcement"),
      }),
    )
    .describe("Only assessments with a concrete date or a resolvable relative date. Empty if none."),
});

async function announcementEvents(email: string, course: Course) {
  const items = (await listAnnouncements(email, course.id)).filter(
    (a) => a.text && Date.parse(a.creationTime) > Date.now() - 21 * DAY,
  );
  if (!items.length) return [];
  const text = items
    .map((a) => `[posted ${a.creationTime}]\n${a.text!.slice(0, 1200)}`)
    .join("\n---\n");
  const out = await extract({
    schema: announcementSchema,
    system:
      "You read university course announcements from Pakistan and pull out upcoming quizzes, exams, assignment and project dates. Resolve relative dates ('next Monday', 'kal') against the post date. Ignore anything without a date. Never invent events.",
    prompt: `Course: ${course.name}\nToday: ${new Date().toISOString()}\n\n${text}`,
  });
  return out.events
    .map((e) => ({ ...e, at: Date.parse(e.when) }))
    .filter((e) => Number.isFinite(e.at) && e.at > Date.now() - DAY && e.at < Date.now() + 120 * DAY);
}

export async function runDeadlineAgent(email: string) {
  const courses = await listCourses(email);
  let fromWork = 0;
  let fromAnnouncements = 0;
  let calendared = 0;

  for (const course of courses) {
    const [work, subs] = await Promise.all([
      listCourseWork(email, course.id),
      listMySubmissions(email, course.id).catch(() => []),
    ]);
    const subByWork = new Map(subs.map((s) => [s.courseWorkId, s]));

    const items: {
      id: string;
      source: "classroom" | "announcement";
      title: string;
      kind: Kind;
      dueAt: number;
      link?: string;
      state: "pending" | "submitted" | "late";
    }[] = [];

    for (const cw of work) {
      const dueAt = dueToEpoch(cw);
      if (!dueAt || dueAt < Date.now() - 14 * DAY) continue;
      const sub = subByWork.get(cw.id);
      const done = sub?.state === "TURNED_IN" || sub?.state === "RETURNED";
      items.push({
        id: `cw_${cw.id}`,
        source: "classroom",
        title: cw.title,
        kind: classify(`${cw.title} ${cw.description?.slice(0, 80) ?? ""}`),
        dueAt,
        link: cw.alternateLink,
        state: done ? "submitted" : dueAt < Date.now() ? "late" : "pending",
      });
    }

    try {
      for (const e of await announcementEvents(email, course)) {
        const key = `${course.id}_${e.kind}_${new Date(e.at).toISOString().slice(0, 10)}`;
        // Skip if Classroom already has coursework due the same day of the same kind.
        if (items.some((i) => i.kind === e.kind && Math.abs(i.dueAt - e.at) < DAY)) continue;
        items.push({
          id: `an_${key}`,
          source: "announcement",
          title: e.title,
          kind: e.kind,
          dueAt: e.at,
          link: course.alternateLink,
          state: e.at < Date.now() ? "late" : "pending",
        });
      }
    } catch (err) {
      await logRun(email, "Deadlines", `Could not read announcements for ${course.name}: ${errorMessage(err)}`, "watch");
    }

    for (const it of items) {
      const existing = await db.query.deadlines.findFirst({
        where: and(eq(deadlines.id, it.id), eq(deadlines.userEmail, email)),
      });
      let calendarEventId = existing?.calendarEventId ?? null;
      if (it.state !== "submitted" && it.dueAt > Date.now()) {
        const isTimed = it.kind === "exam" || it.kind === "quiz";
        calendarEventId = await upsertEvent(
          email,
          {
            janusId: it.id,
            summary: `${it.kind === "exam" ? "Exam" : it.kind === "quiz" ? "Quiz" : "Due"} · ${it.title} — ${course.name}`,
            description: `${it.link ?? ""}\n\nAdded by Saathi from ${it.source === "classroom" ? "Google Classroom" : "a course announcement"}.`,
            start: isTimed ? it.dueAt : it.dueAt - 30 * 60_000,
            end: isTimed ? it.dueAt + 60 * 60_000 : it.dueAt,
            colorId: KIND_COLOR[it.kind],
            reminders: KIND_REMINDERS[it.kind],
          },
          calendarEventId,
        );
        if (!existing?.calendarEventId) calendared++;
      }
      const row = {
        userEmail: email,
        source: it.source,
        courseName: course.name,
        title: it.title,
        kind: it.kind,
        dueAt: it.dueAt,
        link: it.link ?? null,
        state: it.state,
        calendarEventId,
        updatedAt: Date.now(),
      };
      // Upsert on (user, id): classmates share Classroom ids, and two runs can overlap.
      await db
        .insert(deadlines)
        .values({ id: it.id, ...row })
        .onConflictDoUpdate({ target: [deadlines.userEmail, deadlines.id], set: row });
      if (it.source === "classroom") fromWork++;
      else fromAnnouncements++;
    }
  }

  const summary =
    `Read ${courses.length} Classroom courses: ${fromWork} coursework items` +
    (fromAnnouncements ? `, ${fromAnnouncements} dates found in announcements` : "") +
    (calendared ? `. Added ${calendared} new events to your calendar.` : ". Calendar already up to date.");
  await logRun(email, "Deadlines", summary, "note");
  return { courses: courses.length, fromWork, fromAnnouncements, calendared };
}
