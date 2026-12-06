import "server-only";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import type { ModelMessage } from "ai";
import { db, courses, transcripts, type Assessment } from "@/db";
import { normaliseSemesters } from "@/lib/grades";
import { extract } from "@/lib/llm";
import { logRun } from "./log";

const schema = z.object({
  pageKind: z.enum(["marks", "grades", "attendance", "timetable", "other"]),
  courses: z.array(
    z.object({
      code: z.string().describe("Course code like CS-301. If absent, a short slug of the title."),
      title: z.string(),
      creditHours: z.number().nullable(),
      grade: z.string().nullable().describe("Letter grade if shown, e.g. B+"),
      attendancePercent: z.number().nullable(),
      assessments: z
        .array(
          z.object({
            name: z.string().describe("e.g. Quiz 1, Assignment 2, Mid Term"),
            obtained: z.number().nullable().describe("Marks obtained, null if not yet graded"),
            total: z.number().describe("Maximum marks"),
            weight: z.number().nullable().describe("Weightage in % of the final grade if shown"),
          }),
        )
        .describe("Every individual graded component listed on the page for this course"),
    }),
  ),
});

export type PortalInput = { url?: string; title?: string; text?: string; image?: { base64: string; mediaType: string } };

/** Weighted percentage of what has been graded so far. */
export function currentPercent(list: Assessment[]): number | null {
  const graded = list.filter((a) => a.obtained != null && a.total > 0);
  if (!graded.length) return null;
  const weighted = graded.filter((a) => a.weight != null && a.weight > 0);
  if (weighted.length === graded.length) {
    const w = weighted.reduce((s, a) => s + a.weight!, 0);
    return (weighted.reduce((s, a) => s + (a.obtained! / a.total) * a.weight!, 0) / w) * 100;
  }
  return (graded.reduce((s, a) => s + a.obtained!, 0) / graded.reduce((s, a) => s + a.total, 0)) * 100;
}

const transcriptSchema = z.object({
  semesters: z.array(
    z.object({
      number: z.number().nullable().describe("Semester number, e.g. 3 for \"Semester - 3\""),
      term: z.string().describe("Session as written, e.g. FALL-2023 or SPRING-2024"),
      sgpa: z.number().nullable().describe("SGPA printed for this semester, null if not shown"),
      cgpa: z.number().nullable().describe("CGPA printed after this semester, null if not shown"),
      courses: z.array(
        z.object({
          title: z.string(),
          creditHours: z.number(),
          grade: z.string().describe("Letter grade exactly as shown, e.g. A-, B+, S"),
          gradePoints: z.number().nullable().describe("The GP column (credit hours x grade point), null if not shown"),
        }),
      ),
    }),
  ),
});

/** The Grade Report lists every past semester with SGPA, not marks for the current one. */
export function isGradeReport(input: PortalInput) {
  return /grades*report|gradereport|transcript/i.test(`${input.url ?? ""} ${input.title ?? ""}`) || /SGPA/.test(input.text ?? "");
}

async function ingestTranscript(email: string, input: PortalInput) {
  const out = await extract({
    schema: transcriptSchema,
    system:
      "You read the Grade Report page of the Air University student portal. It lists every completed semester with its courses, credit hours, letter grade and grade points (GP), and usually SGPA and CGPA. Extract every semester and every course exactly as shown. Do not invent values that are not on the page.",
    messages: [{ role: "user", content: `Page title: ${input.title ?? "unknown"}
URL: ${input.url ?? "unknown"}

${(input.text ?? "").slice(0, 60_000)}` }],
  });
  if (!out.semesters.length) throw new Error("No semesters found on this page.");
  const semesters = normaliseSemesters(out.semesters);
  await db
    .insert(transcripts)
    .values({ userEmail: email, semesters })
    .onConflictDoUpdate({ target: transcripts.userEmail, set: { semesters, updatedAt: Date.now() } });
  const n = semesters.reduce((t, s) => t + s.courses.length, 0);
  const cgpa = semesters.at(-1)?.cgpa;
  await logRun(email, "Portal", `Read your grade report: ${semesters.length} semesters, ${n} courses${cgpa != null ? `, CGPA ${cgpa.toFixed(2)}` : ""}.`, "note");
  return { kind: "grades" as const, updated: semesters.length };
}

export async function ingestPortal(email: string, input: PortalInput) {
  if (isGradeReport(input)) return ingestTranscript(email, input);
  const system =
    "You read pages from a Pakistani university student portal (Air University) and extract per-course data exactly as shown: marks for each quiz, assignment, mid and final, attendance percentages, credit hours and letter grades. Do not guess numbers that are not on the page. Keep course codes exactly as written.";
  const header = `Page title: ${input.title ?? "unknown"}\nURL: ${input.url ?? "unknown"}`;
  const messages: ModelMessage[] = [
    {
      role: "user",
      content: [
        { type: "text", text: `${header}\n\n${(input.text ?? "").slice(0, 60_000)}` },
        ...(input.image ? [{ type: "file" as const, mediaType: input.image.mediaType, data: input.image.base64 }] : []),
      ],
    },
  ];
  const out = await extract({ schema, system, messages });

  let updated = 0;
  for (const c of out.courses) {
    const code = c.code.trim().toUpperCase();
    const existing = await db.query.courses.findFirst({
      where: and(eq(courses.userEmail, email), eq(courses.code, code)),
    });
    const assessments: Assessment[] = c.assessments.length ? c.assessments : (existing?.assessments ?? []);
    const row = {
      title: c.title || existing?.title || code,
      creditHours: c.creditHours ?? existing?.creditHours ?? 3,
      assessments,
      percent: currentPercent(assessments) ?? existing?.percent ?? null,
      grade: c.grade ?? existing?.grade ?? null,
      attendance: c.attendancePercent ?? existing?.attendance ?? null,
      updatedAt: Date.now(),
    };
    if (existing) await db.update(courses).set(row).where(and(eq(courses.userEmail, email), eq(courses.code, code)));
    else await db.insert(courses).values({ userEmail: email, code, ...row });
    updated++;
  }

  const lowAtt = out.courses.filter((c) => c.attendancePercent != null && c.attendancePercent < 80);
  await logRun(
    email,
    "Portal",
    `Read your ${out.pageKind} page and updated ${updated} course${updated === 1 ? "" : "s"}` +
      (lowAtt.length ? `. Attendance is under 80% in ${lowAtt.map((c) => c.title).join(", ")}.` : "."),
    lowAtt.length ? "watch" : "note",
  );
  return { kind: out.pageKind, updated };
}
