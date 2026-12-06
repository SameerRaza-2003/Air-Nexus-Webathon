import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { CalendarPlus } from "lucide-react";
import { db, studyBlocks } from "@/db";
import { requireUser } from "@/lib/session";
import { priorities } from "@/agents/planner";
import { ActionButton } from "@/components/action-button";
import { ImportForm } from "@/components/import-form";
import { Badge, Card, CardHeader, Empty, PageHeader, cx } from "@/components/ui";
import { fmt, dayKey } from "@/lib/time";
import { importMarks, makePlan } from "../actions";
import { GradesTabs } from "./tabs";

function pctTone(p: number | null) {
  if (p == null) return "text-ink-3";
  if (p < 60) return "text-urgent";
  if (p < 75) return "text-watch";
  return "text-safe";
}

export default async function GradesPage() {
  const user = await requireUser();
  const [ranked, blocks] = await Promise.all([
    priorities(user.email),
    db.query.studyBlocks.findMany({ where: eq(studyBlocks.userEmail, user.email), orderBy: asc(studyBlocks.start) }),
  ]);
  const maxScore = ranked[0]?.score || 1;
  const byDay = new Map<string, typeof blocks>();
  for (const b of blocks) byDay.set(dayKey(b.start), [...(byDay.get(dayKey(b.start)) ?? []), b]);

  return (
    <>
      <PageHeader
        eyebrow="Portal + Planner agents"
        title="Where your marks need you"
        lede={`Subjects ranked by how far below ${user.targetGrade}% you are, how many credit hours they carry and how close the next quiz or exam is.`}
        action={
          <>
            <ActionButton action={makePlan} pending="Planning…" variant="secondary">
              Rebuild plan
            </ActionButton>
            <ActionButton action={makePlan} pending="Adding…" fields={{ calendar: "1" }}>
              <CalendarPlus size={15} aria-hidden /> Plan into my calendar
            </ActionButton>
          </>
        }
      />
      <GradesTabs />

      {ranked.length === 0 ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader eyebrow="Recommended" title="Sync with the browser extension" />
            <div className="px-5 py-4 text-[14px] text-ink-2">
              <ol className="list-decimal space-y-1.5 pl-5">
                <li>
                  Load the <code className="num">extension/</code> folder in Chrome (Extensions → Developer mode → Load unpacked).
                </li>
                <li>
                  Paste your sync token from{" "}
                  <Link href="/settings" className="underline underline-offset-4">
                    Settings
                  </Link>{" "}
                  into its popup.
                </li>
                <li>Open your marks or attendance page on portals.au.edu.pk and press “Sync this page to Saathi”.</li>
              </ol>
              <p className="mt-3 text-[13px] text-ink-3">Your portal password never leaves your browser.</p>
            </div>
          </Card>
          <Card>
            <CardHeader eyebrow="Or" title="Import a page by hand" />
            <ImportForm action={importMarks} />
          </Card>
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
          <Card>
            <CardHeader eyebrow="Priority order" title="Subjects" />
            <ol className="divide-y divide-rule-2">
              {ranked.map((p, i) => (
                <li key={p.code} className="grid grid-cols-[32px_1fr_auto] gap-4 px-5 py-4">
                  <span className="display pt-0.5 text-[26px] text-ink-3">{i + 1}</span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-3">
                      <p className="text-[15px] font-semibold">{p.title}</p>
                      <span className="num text-[12px] text-ink-3">{p.code}</span>
                    </div>
                    <p className="mt-1 text-[13px] text-ink-2">{p.reasons.join(" · ")}</p>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-rule-2" aria-hidden>
                      <div
                        className={cx("h-full rounded-full", i === 0 ? "bg-urgent" : i < 3 ? "bg-watch" : "bg-ink-3")}
                        style={{ width: `${Math.max(6, (p.score / maxScore) * 100)}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 text-right">
                    <span className={cx("display text-[30px]", pctTone(p.percent))}>
                      {p.percent == null ? "—" : `${p.percent.toFixed(0)}%`}
                    </span>
                    <span className="num text-[12px] text-ink-3">{p.hours}h this week</span>
                    {p.attendance != null && (
                      <Badge tone={p.attendance < 75 ? "urgent" : p.attendance < 80 ? "watch" : "plain"}>
                        att {p.attendance.toFixed(0)}%
                      </Badge>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </Card>

          <div className="flex flex-col gap-6">
            <Card>
              <CardHeader eyebrow="Next 7 days" title="Study plan" />
              {blocks.length === 0 ? (
                <Empty title="No plan yet">Press “Rebuild plan”. Blocks go into free time around your calendar.</Empty>
              ) : (
                <div className="divide-y divide-rule-2">
                  {[...byDay.entries()].map(([k, items]) => (
                    <div key={k} className="px-5 py-3">
                      <p className="eyebrow mb-2">{fmt(items[0].start, "EEEE d MMM")}</p>
                      <ul className="flex flex-col gap-1.5">
                        {items.map((b) => (
                          <li key={b.id} className="grid grid-cols-[108px_1fr] gap-3 text-[14px]">
                            <span className="num text-ink-3">
                              {fmt(b.start, "HH:mm")}–{fmt(b.end, "HH:mm")}
                            </span>
                            <span>
                              <span className="font-medium">{b.courseTitle}</span>
                              {b.calendarEventId && <span className="text-[12px] text-safe"> · on calendar</span>}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </Card>
            <Card>
              <CardHeader eyebrow="Fallback" title="Import another page" />
              <ImportForm action={importMarks} />
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
