import { NextResponse, type NextRequest } from "next/server";
import { and, asc, eq, gte, ne } from "drizzle-orm";
import { db, users, deadlines, courses, studyBlocks, transcripts } from "@/db";
import { attendanceAdvice, attendanceRisk } from "@/lib/attendance";
import { analyse, normaliseSemesters } from "@/lib/grades";
import { priorities } from "@/agents/planner";
import { errorMessage } from "@/agents/log";

const DAY = 86_400_000;
const noStore = { "cache-control": "no-store" };

/**
 * Read-only summary for a desk companion: pending deadlines, attendance risk, GPA and the study plan.
 * Uses the same sync token as the browser extension. `?email=` makes sure the token belongs to that student.
 */
export async function GET(req: NextRequest) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Missing sync token" }, { status: 401, headers: noStore });
  const user = await db.query.users.findFirst({ where: eq(users.syncToken, token) });
  if (!user) return NextResponse.json({ error: "Invalid sync token" }, { status: 401, headers: noStore });

  const want = req.nextUrl.searchParams.get("email")?.trim().toLowerCase();
  if (want && want !== user.email.toLowerCase()) {
    return NextResponse.json({ error: "This sync token belongs to a different account" }, { status: 403, headers: noStore });
  }

  try {
    const now = Date.now();
    const email = user.email;
    const [due, courseRows, blocks, transcript, ranked] = await Promise.all([
      db.query.deadlines.findMany({
        where: and(eq(deadlines.userEmail, email), ne(deadlines.state, "submitted"), gte(deadlines.dueAt, now - 14 * DAY)),
        orderBy: asc(deadlines.dueAt),
      }),
      db.query.courses.findMany({ where: eq(courses.userEmail, email) }),
      db.query.studyBlocks.findMany({
        where: and(eq(studyBlocks.userEmail, email), gte(studyBlocks.end, now)),
        orderBy: asc(studyBlocks.start),
      }),
      db.query.transcripts.findFirst({ where: eq(transcripts.userEmail, email) }),
      priorities(email).catch(() => []),
    ]);

    const semesters = normaliseSemesters(transcript?.semesters ?? []);
    const grades = analyse(semesters);
    const last = semesters.filter((s) => s.sgpa != null).at(-1);

    return NextResponse.json(
      {
        account: { email, name: user.name },
        now,
        deadlines: due.slice(0, 40).map((d) => ({
          course: d.courseName,
          title: d.title,
          kind: d.kind,
          dueAt: d.dueAt,
          overdue: d.dueAt < now,
          state: d.state,
        })),
        attendance: courseRows.map((c) => {
          const risk = attendanceRisk(c);
          return {
            code: c.code,
            title: c.title,
            percent: risk.percent,
            attended: c.attended,
            held: c.held,
            status: risk.status,
            canMiss: risk.canMiss,
            mustAttend: risk.mustAttend,
            advice: attendanceAdvice(risk),
          };
        }),
        grades: {
          cgpa: grades.cgpa,
          lastSgpa: last?.sgpa ?? null,
          lastTerm: last?.term ?? null,
          lastChange: grades.lastChange,
          best: grades.best,
          semesters: grades.semesters,
          creditHours: grades.creditHours,
          targetPercent: user.targetGrade,
          current: courseRows.map((c) => ({ code: c.code, title: c.title, percent: c.percent, grade: c.grade })),
        },
        study: {
          blocks: blocks.slice(0, 20).map((b) => ({ course: b.courseTitle, start: b.start, end: b.end, reason: b.reason })),
          priorities: ranked.slice(0, 6).map((p) => ({
            code: p.code,
            title: p.title,
            hours: p.hours,
            reasons: p.reasons,
            next: p.next ?? null,
          })),
        },
        updated: {
          deadlines: due.reduce((m, d) => Math.max(m, d.updatedAt), 0) || null,
          courses: courseRows.reduce((m, c) => Math.max(m, c.updatedAt), 0) || null,
          transcript: transcript?.updatedAt ?? null,
        },
      },
      { headers: noStore },
    );
  } catch (err) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500, headers: noStore });
  }
}
