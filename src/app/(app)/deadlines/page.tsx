import Link from "next/link";
import { and, asc, eq, gte } from "drizzle-orm";
import { ExternalLink, CalendarCheck2 } from "lucide-react";
import { db, deadlines, type Kind } from "@/db";
import { requireUser } from "@/lib/session";
import { Badge, Card, Empty, PageHeader, cx } from "@/components/ui";
import { ActionButton } from "@/components/action-button";
import { dayKey, fmt, relative, urgencyTone, daysUntil } from "@/lib/time";
import { syncClassroom } from "../actions";

const KINDS: { key: Kind | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "exam", label: "Exams" },
  { key: "quiz", label: "Quizzes" },
  { key: "assignment", label: "Assignments" },
  { key: "project", label: "Projects" },
  { key: "lab", label: "Labs" },
];

export default async function DeadlinesPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const user = await requireUser();
  const { kind = "all" } = await searchParams;
  const rows = await db.query.deadlines.findMany({
    where: and(eq(deadlines.userEmail, user.email), gte(deadlines.dueAt, Date.now() - 7 * 86_400_000)),
    orderBy: asc(deadlines.dueAt),
  });
  const filtered = rows.filter((r) => kind === "all" || r.kind === kind);

  const groups = new Map<string, typeof filtered>();
  for (const r of filtered) {
    const k = r.dueAt < Date.now() && r.state !== "submitted" ? "overdue" : dayKey(r.dueAt);
    if (r.dueAt < Date.now() && r.state === "submitted") continue;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }

  const pending = rows.filter((r) => r.state !== "submitted" && r.dueAt > Date.now());
  const thisWeek = pending.filter((r) => daysUntil(r.dueAt) < 7).length;
  const onCalendar = rows.filter((r) => r.calendarEventId).length;

  return (
    <>
      <PageHeader
        eyebrow="Deadlines agent · Google Classroom"
        title="What’s due"
        lede="Every piece of coursework, plus quizzes and exams your teachers only mentioned in announcements. Each one is on your Google Calendar with reminders."
        action={
          <ActionButton action={syncClassroom} pending="Reading Classroom…">
            Sync Classroom
          </ActionButton>
        }
      />

      <div className="mb-8 grid grid-cols-3 divide-x divide-rule rounded-lg border border-rule bg-sheet">
        <div className="px-5 py-4">
          <p className="eyebrow">Pending</p>
          <p className="display text-[36px]">{pending.length}</p>
        </div>
        <div className="px-5 py-4">
          <p className="eyebrow">Due in 7 days</p>
          <p className={cx("display text-[36px]", thisWeek > 3 && "text-urgent")}>{thisWeek}</p>
        </div>
        <div className="px-5 py-4">
          <p className="eyebrow">On calendar</p>
          <p className="display text-[36px]">{onCalendar}</p>
        </div>
      </div>

      <nav aria-label="Filter by type" className="mb-5 flex flex-wrap gap-2">
        {KINDS.map((k) => (
          <Link
            key={k.key}
            href={k.key === "all" ? "/deadlines" : `/deadlines?kind=${k.key}`}
            aria-current={kind === k.key ? "page" : undefined}
            className={cx(
              "inline-flex h-9 items-center rounded-full border px-4 text-[13px] transition-colors",
              kind === k.key ? "border-ink bg-ink text-paper" : "border-rule text-ink-2 hover:border-ink-3",
            )}
          >
            {k.label}
          </Link>
        ))}
      </nav>

      {groups.size === 0 ? (
        <Card>
          <Empty title="Nothing here yet">
            Press <strong>Sync Classroom</strong> and the agent will read every active course, its coursework and recent
            announcements.
          </Empty>
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          {[...groups.entries()].map(([key, items]) => (
            <Card key={key}>
              <header className="flex items-baseline justify-between border-b border-rule-2 px-5 py-3">
                <h2 className={cx("display text-[24px]", key === "overdue" && "text-urgent")}>
                  {key === "overdue" ? "Overdue" : fmt(items[0].dueAt, "EEEE, d MMMM")}
                </h2>
                {key !== "overdue" && (
                  <span className="num text-[12px] text-ink-3">
                    {daysUntil(items[0].dueAt) === 0 ? "today" : `in ${daysUntil(items[0].dueAt)}d`}
                  </span>
                )}
              </header>
              <ul className="divide-y divide-rule-2">
                {items.map((d) => (
                  <li key={d.id} className="grid grid-cols-[1fr_auto] items-center gap-4 px-5 py-3.5 md:grid-cols-[96px_1fr_auto_auto]">
                    <Badge tone={d.kind === "exam" || d.kind === "quiz" ? "urgent" : d.kind === "project" ? "note" : "plain"} className="hidden md:inline-flex justify-self-start">
                      {d.kind}
                    </Badge>
                    <div className="min-w-0">
                      <p className={cx("truncate text-[15px] font-medium", d.state === "submitted" && "text-ink-3 line-through")}>{d.title}</p>
                      <p className="truncate text-[13px] text-ink-3">
                        {d.courseName}
                        {d.source === "announcement" && " · from an announcement"}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      {d.calendarEventId && <CalendarCheck2 size={15} className="text-safe" aria-label="On your calendar" />}
                      <Badge tone={urgencyTone(d.dueAt, d.state)}>{d.state === "submitted" ? "done" : relative(d.dueAt)}</Badge>
                    </div>
                    {d.link ? (
                      <a
                        href={d.link}
                        target="_blank"
                        rel="noreferrer"
                        className="hidden size-9 place-items-center rounded-md text-ink-3 hover:bg-rule-2 hover:text-ink md:grid"
                        aria-label={`Open ${d.title} in Classroom`}
                      >
                        <ExternalLink size={15} />
                      </a>
                    ) : (
                      <span className="hidden md:block" />
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
