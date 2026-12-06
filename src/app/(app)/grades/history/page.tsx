import Link from "next/link";
import { eq } from "drizzle-orm";
import { TrendingDown, TrendingUp, Minus } from "lucide-react";
import { db, courses, transcripts } from "@/db";
import { requireUser } from "@/lib/session";
import { analyse, normaliseSemesters, GRADE_POINTS } from "@/lib/grades";
import { ImportForm } from "@/components/import-form";
import { Badge, Card, CardHeader, Empty, PageHeader, Stat, cx } from "@/components/ui";
import { fmt } from "@/lib/time";
import { importMarks } from "../../actions";
import { GradesTabs } from "../tabs";
import { GpaChart } from "./gpa-chart";
import { TargetCalculator } from "./target-calculator";
import { PrintButton } from "./print-button";

const BAR = "#3b6fb0";

const gradeTone = (g: string) => {
  const p = GRADE_POINTS[g];
  if (p == null) return "plain" as const;
  return p >= 3.67 ? ("safe" as const) : p >= 3 ? ("plain" as const) : p >= 2.33 ? ("watch" as const) : ("urgent" as const);
};

export default async function GradeHistoryPage() {
  const user = await requireUser();
  const [row, current] = await Promise.all([
    db.query.transcripts.findFirst({ where: eq(transcripts.userEmail, user.email) }),
    db.query.courses.findMany({ where: eq(courses.userEmail, user.email), columns: { creditHours: true } }),
  ]);
  const semesters = normaliseSemesters(row?.semesters ?? []);
  const a = analyse(semesters);
  const currentHours = current.reduce((t, c) => t + c.creditHours, 0);
  const maxCount = Math.max(1, ...a.distribution.map((d) => d.count));
  const Trend = a.lastChange == null || a.lastChange === 0 ? Minus : a.lastChange > 0 ? TrendingUp : TrendingDown;

  return (
    <>
      <PageHeader
        eyebrow="Portal agent · Grade Report"
        title="Your grade history"
        lede={
          semesters.length
            ? `${a.semesters} semesters, ${a.creditHours} credit hours graded. Last synced ${fmt(row!.updatedAt, "d MMM, HH:mm")}.`
            : "Every completed semester, your SGPA and CGPA trend, and what you need this semester."
        }
        action={semesters.length ? <PrintButton /> : undefined}
      />
      <GradesTabs />

      {semesters.length === 0 ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader eyebrow="Recommended" title="Sync your Grade Report" />
            <div className="px-5 py-4 text-[14px] text-ink-2">
              <ol className="list-decimal space-y-1.5 pl-5">
                <li>
                  On portals.au.edu.pk, open <strong>Grade Report</strong> from the menu.
                </li>
                <li>Press “Sync this page to Saathi” in the corner. Every semester on the page is read in one go.</li>
                <li>Come back here for the analysis.</li>
              </ol>
              <p className="mt-3 text-[13px] text-ink-3">
                Extension not set up yet? See{" "}
                <Link href="/settings" className="underline underline-offset-4">
                  Settings
                </Link>
                .
              </p>
            </div>
          </Card>
          <Card>
            <CardHeader eyebrow="Or" title="Paste the Grade Report page" />
            <ImportForm action={importMarks} />
          </Card>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <Card className="grid grid-cols-2 divide-rule-2 md:grid-cols-4 md:divide-x">
            <Stat label="CGPA" value={a.cgpa?.toFixed(2) ?? "—"} hint="out of 4.00" tone={a.cgpa == null ? undefined : a.cgpa >= 3.5 ? "safe" : a.cgpa < 2.5 ? "urgent" : undefined} />
            <Stat label="Credit hours" value={a.creditHours} hint={`over ${a.semesters} semesters`} />
            <Stat label="Best semester" value={a.best?.sgpa.toFixed(2) ?? "—"} hint={a.best?.term} />
            <Stat
              label="Last semester"
              value={
                <span className="inline-flex items-center gap-2">
                  <Trend size={26} aria-hidden />
                  {a.lastChange == null ? "—" : `${a.lastChange > 0 ? "+" : ""}${a.lastChange.toFixed(2)}`}
                </span>
              }
              hint="SGPA change vs the one before"
              tone={a.lastChange == null || a.lastChange === 0 ? undefined : a.lastChange > 0 ? "safe" : "urgent"}
            />
          </Card>

          <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
            <Card>
              <CardHeader eyebrow="Trend" title="SGPA and CGPA by semester" />
              <div className="px-5 py-4">
                <GpaChart points={semesters.map((s) => ({ term: s.term, number: s.number, sgpa: s.sgpa, cgpa: s.cgpa }))} />
              </div>
            </Card>

            <Card>
              <CardHeader eyebrow="All semesters" title="Grade distribution" />
              <div className="px-5 py-4">
                <p className="mb-3 text-[13px] text-ink-3">Number of courses at each grade (S and 0-credit courses left out).</p>
                <div className="flex h-44 items-end gap-2" role="img" aria-label={a.distribution.map((d) => `${d.grade}: ${d.count}`).join(", ")}>
                  {a.distribution.map((d) => (
                    <div key={d.grade} className="group relative flex h-full flex-1 flex-col items-center justify-end gap-1.5" title={`${d.grade}: ${d.count} course${d.count === 1 ? "" : "s"}`}>
                      <span className="num text-[12px] text-ink-2">{d.count}</span>
                      <div className="w-full max-w-6 rounded-t-[4px] transition-opacity group-hover:opacity-80" style={{ height: `${(d.count / maxCount) * 75}%`, background: BAR }} />
                      <span className="num text-[12px] font-medium text-ink">{d.grade}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card>
              <CardHeader eyebrow="Report" title="What stands out" />
              <ul className="flex flex-col gap-3 px-5 py-4 text-[14px] text-ink-2">
                {a.lastChange != null && (
                  <li>
                    {a.lastChange > 0.05
                      ? `Your SGPA went up by ${a.lastChange.toFixed(2)} last semester. Keep the routine that got you there.`
                      : a.lastChange < -0.05
                        ? `Your SGPA dropped by ${Math.abs(a.lastChange).toFixed(2)} last semester. The subjects below are where it slipped.`
                        : "Your SGPA held steady last semester."}
                  </li>
                )}
                {a.theory != null && a.lab != null && (
                  <li>
                    Theory courses average <span className="num font-medium text-ink">{a.theory.toFixed(2)}</span>, labs{" "}
                    <span className="num font-medium text-ink">{a.lab.toFixed(2)}</span>.{" "}
                    {a.lab - a.theory >= 0.2 ? "Labs are lifting your CGPA; theory exams are where the points are." : a.theory - a.lab >= 0.2 ? "Labs are pulling you down more than theory." : "Both pull their weight evenly."}
                  </li>
                )}
                {a.distribution.length > 0 && (
                  <li>
                    {Math.round(((a.distribution.filter((d) => GRADE_POINTS[d.grade] >= 3.67).reduce((t, d) => t + d.count, 0) / a.distribution.reduce((t, d) => t + d.count, 0)) * 100))}% of your
                    graded courses are A or A-.
                  </li>
                )}
              </ul>
            </Card>

            <Card>
              <CardHeader eyebrow="Strongest" title="Best results" />
              <ul className="divide-y divide-rule-2">
                {a.strongest.map((c) => (
                  <li key={c.title + c.term} className="flex items-center justify-between gap-3 px-5 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-[14px]">{c.title}</p>
                      <p className="num text-[11px] text-ink-3">{c.term}</p>
                    </div>
                    <Badge tone={gradeTone(c.grade)}>{c.grade}</Badge>
                  </li>
                ))}
              </ul>
            </Card>

            <Card>
              <CardHeader eyebrow="Weakest" title="Where points were lost" />
              {a.weakest.length === 0 ? (
                <Empty title="Nothing below A-">Every graded course is an A or A-.</Empty>
              ) : (
                <ul className="divide-y divide-rule-2">
                  {a.weakest.map((c) => (
                    <li key={c.title + c.term} className="flex items-center justify-between gap-3 px-5 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-[14px]">{c.title}</p>
                        <p className="num text-[11px] text-ink-3">{c.term}</p>
                      </div>
                      <Badge tone={gradeTone(c.grade)}>{c.grade}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-[1fr_2fr]">
            <Card className="self-start">
              <CardHeader eyebrow="This semester" title="Reach a target CGPA" />
              <div className="px-5 py-4">
                <TargetCalculator points={a.totalPoints} hours={a.creditHours} cgpa={a.cgpa} defaultHours={currentHours >= 9 && currentHours <= 24 ? currentHours : 18} />
              </div>
            </Card>

            <Card>
              <CardHeader eyebrow="Transcript" title="Semester by semester" />
              <div className="grid gap-x-6 gap-y-2 px-5 py-4 md:grid-cols-2">
                {semesters.map((s) => (
                  <details key={s.term} className="group border-b border-rule-2 py-2 last:border-0 md:[&:nth-last-child(2)]:border-0" open={semesters.length <= 2}>
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-1">
                      <span>
                        <span className="text-[14px] font-medium">{s.number != null ? `Semester ${s.number}` : s.term}</span>{" "}
                        <span className="num text-[12px] text-ink-3">{s.term}</span>
                      </span>
                      <span className="num text-[13px] text-ink-2">
                        SGPA <span className="font-semibold text-ink">{s.sgpa?.toFixed(2) ?? "—"}</span>
                      </span>
                    </summary>
                    <table className="mt-2 w-full text-[13px]">
                      <thead>
                        <tr className="text-left text-ink-3">
                          <th className="pb-1 font-normal">Course</th>
                          <th className="pb-1 text-right font-normal">Cr</th>
                          <th className="pb-1 text-right font-normal">Grade</th>
                          <th className="pb-1 text-right font-normal">GP</th>
                        </tr>
                      </thead>
                      <tbody>
                        {s.courses.map((c) => (
                          <tr key={c.title} className="border-t border-rule-2">
                            <td className="py-1 pr-2">{c.title}</td>
                            <td className="num py-1 text-right">{c.creditHours}</td>
                            <td className={cx("num py-1 text-right font-medium", gradeTone(c.grade) === "urgent" ? "text-urgent" : gradeTone(c.grade) === "watch" ? "text-watch" : "text-ink")}>
                              {c.grade}
                            </td>
                            <td className="num py-1 text-right text-ink-2">{c.gradePoints ?? "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </details>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
