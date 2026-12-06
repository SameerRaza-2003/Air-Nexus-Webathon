import type { Semester } from "@/db/schema";

/** Air University 4.0 scale. S/P/W/I carry no grade points and are left out of GPA. */
export const GRADE_POINTS: Record<string, number> = {
  A: 4,
  "A-": 3.67,
  "B+": 3.33,
  B: 3,
  "B-": 2.67,
  "C+": 2.33,
  C: 2,
  "C-": 1.67,
  "D+": 1.33,
  D: 1,
  F: 0,
};
export const GRADE_ORDER = Object.keys(GRADE_POINTS);

const counts = (grade: string, creditHours: number) => creditHours > 0 && grade.toUpperCase() in GRADE_POINTS;
const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Fills in grade points, SGPA and CGPA where the portal left them out, in semester order.
 * Values the portal printed are kept as they are.
 */
export function normaliseSemesters(input: Semester[]): Semester[] {
  const sorted = [...input].sort((a, b) => (a.number ?? 99) - (b.number ?? 99));
  let cumPoints = 0;
  let cumHours = 0;
  return sorted.map((s) => {
    const courses = s.courses.map((c) => {
      const grade = c.grade.trim().toUpperCase();
      const gp = c.gradePoints ?? (counts(grade, c.creditHours) ? round2(GRADE_POINTS[grade] * c.creditHours) : null);
      return { ...c, grade, gradePoints: gp };
    });
    const graded = courses.filter((c) => counts(c.grade, c.creditHours));
    const hours = graded.reduce((t, c) => t + c.creditHours, 0);
    const points = graded.reduce((t, c) => t + GRADE_POINTS[c.grade] * c.creditHours, 0);
    cumPoints += points;
    cumHours += hours;
    return {
      ...s,
      courses,
      sgpa: s.sgpa ?? (hours ? round2(points / hours) : null),
      cgpa: s.cgpa ?? (cumHours ? round2(cumPoints / cumHours) : null),
    };
  });
}

export type GradeAnalysis = {
  cgpa: number | null;
  creditHours: number;
  semesters: number;
  best: { term: string; sgpa: number } | null;
  lastChange: number | null;
  distribution: { grade: string; count: number }[];
  strongest: { title: string; grade: string; term: string }[];
  weakest: { title: string; grade: string; term: string }[];
  theory: number | null;
  lab: number | null;
  totalPoints: number;
};

export function analyse(semesters: Semester[]): GradeAnalysis {
  const all = semesters.flatMap((s) => s.courses.map((c) => ({ ...c, term: s.term })));
  const graded = all.filter((c) => counts(c.grade, c.creditHours));
  const hours = graded.reduce((t, c) => t + c.creditHours, 0);
  const points = graded.reduce((t, c) => t + GRADE_POINTS[c.grade] * c.creditHours, 0);
  const withSgpa = semesters.filter((s) => s.sgpa != null);
  const best = withSgpa.reduce<Semester | null>((b, s) => (!b || s.sgpa! > b.sgpa! ? s : b), null);
  const last = withSgpa.at(-1);
  const prev = withSgpa.at(-2);

  const avg = (list: typeof graded) => {
    const h = list.reduce((t, c) => t + c.creditHours, 0);
    return h ? round2(list.reduce((t, c) => t + GRADE_POINTS[c.grade] * c.creditHours, 0) / h) : null;
  };
  const isLab = (t: string) => /\blab\b/i.test(t);
  const byPoints = [...graded].sort((a, b) => GRADE_POINTS[b.grade] - GRADE_POINTS[a.grade] || b.creditHours - a.creditHours);

  return {
    cgpa: semesters.at(-1)?.cgpa ?? (hours ? round2(points / hours) : null),
    creditHours: hours,
    semesters: semesters.length,
    best: best ? { term: best.term, sgpa: best.sgpa! } : null,
    lastChange: last && prev ? round2(last.sgpa! - prev.sgpa!) : null,
    distribution: GRADE_ORDER.map((g) => ({ grade: g, count: graded.filter((c) => c.grade === g).length })).filter((d) => d.count > 0),
    strongest: byPoints.slice(0, 5).map(({ title, grade, term }) => ({ title, grade, term })),
    weakest: byPoints
      .slice(-5)
      .reverse()
      .filter((c) => GRADE_POINTS[c.grade] < 3.67)
      .map(({ title, grade, term }) => ({ title, grade, term })),
    theory: avg(graded.filter((c) => !isLab(c.title))),
    lab: avg(graded.filter((c) => isLab(c.title))),
    totalPoints: round2(points),
  };
}

/** SGPA needed over `nextHours` credit hours to bring the CGPA to `target`. */
export function requiredSgpa(totalPoints: number, totalHours: number, nextHours: number, target: number) {
  if (nextHours <= 0) return null;
  return round2((target * (totalHours + nextHours) - totalPoints) / nextHours);
}
