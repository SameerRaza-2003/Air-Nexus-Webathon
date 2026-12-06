import Link from "next/link";
import { and, asc, eq, gte, ne } from "drizzle-orm";
import { ArrowUpRight, Mail } from "lucide-react";
import { db, deadlines } from "@/db";
import { requireUser } from "@/lib/session";
import { computeAlerts } from "@/agents/alerts";
import { AgentLog } from "@/components/agent-log";
import { Notifier } from "@/components/notifier";
import { ActionButton } from "@/components/action-button";
import { Badge, Card, CardHeader, Empty, PageHeader, cx } from "@/components/ui";
import { fmt, relative, urgencyTone } from "@/lib/time";
import { WorkflowRunner } from "@/components/workflow-runner";
import { WORKFLOW } from "@/agents/orchestrator";
import { runAgentStep, emailDigest } from "../actions";

function greeting() {
  const h = Number(fmt(Date.now(), "H"));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default async function TodayPage() {
  const user = await requireUser();
  const [alerts, upcoming] = await Promise.all([
    computeAlerts(user.email),
    db.query.deadlines.findMany({
      where: and(eq(deadlines.userEmail, user.email), ne(deadlines.state, "submitted"), gte(deadlines.dueAt, Date.now())),
      orderBy: asc(deadlines.dueAt),
      limit: 8,
    }),
  ]);
  const urgent = alerts.filter((a) => a.level === "urgent");
  const watch = alerts.filter((a) => a.level === "watch");

  return (
    <>
      <PageHeader
        eyebrow={fmt(Date.now(), "EEEE, d MMMM yyyy")}
        title={
          <>
            {greeting()}, {user.name.split(" ")[0]}.
          </>
        }
        lede={
          urgent.length
            ? `${urgent.length} ${urgent.length === 1 ? "thing needs" : "things need"} you in the next 24 hours.`
            : watch.length
              ? `Nothing on fire. ${watch.length} ${watch.length === 1 ? "item" : "items"} to keep an eye on this week.`
              : "Nothing urgent. Run the agents to refresh what they know."
        }
        action={
          <>
            <Notifier items={urgent.map((a) => ({ id: a.id, title: a.title, detail: a.detail }))} />
            <ActionButton action={emailDigest} pending="Sending…" variant="secondary">
              <Mail size={15} aria-hidden /> Email me this
            </ActionButton>
            <WorkflowRunner steps={WORKFLOW} run={runAgentStep} />
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader eyebrow="Alerts agent" title="Needs attention" />
            {alerts.length === 0 ? (
              <Empty title="All clear">No overdue work, nothing due in the next three days and no attendance risk.</Empty>
            ) : (
              <ul className="divide-y divide-rule-2">
                {alerts.map((a) => (
                  <li key={a.id} className="flex items-start gap-4 px-5 py-4">
                    <span
                      className={cx("mt-1.5 size-2.5 shrink-0 rounded-full", a.level === "urgent" ? "bg-urgent" : "bg-watch")}
                      aria-hidden
                    />
                    <div className="min-w-0 flex-1">
                      <p className={cx("text-[15px] font-medium", a.level === "urgent" && "text-urgent")}>{a.title}</p>
                      <p className="text-[13px] text-ink-3">{a.detail}</p>
                    </div>
                    {a.href && (
                      <a
                        href={a.href}
                        target={a.href.startsWith("http") ? "_blank" : undefined}
                        rel="noreferrer"
                        aria-label={`Open ${a.title}`}
                        className="grid size-9 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-rule-2 hover:text-ink"
                      >
                        <ArrowUpRight size={16} />
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader
              eyebrow="From Classroom"
              title="Coming up"
              action={
                <Link href="/deadlines" className="text-[13px] text-ink-2 underline-offset-4 hover:underline">
                  All deadlines
                </Link>
              }
            />
            {upcoming.length === 0 ? (
              <Empty title="Nothing scheduled">Sync Classroom from the Deadlines page.</Empty>
            ) : (
              <ul className="divide-y divide-rule-2">
                {upcoming.map((d) => (
                  <li key={d.id} className="grid grid-cols-[1fr_auto] items-center gap-4 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-medium">{d.title}</p>
                      <p className="truncate text-[12px] text-ink-3">
                        {d.courseName} · {d.kind}
                      </p>
                    </div>
                    <Badge tone={urgencyTone(d.dueAt, d.state)}>{relative(d.dueAt)}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <AgentLog email={user.email} />
      </div>
    </>
  );
}
