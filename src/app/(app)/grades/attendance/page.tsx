import Link from "next/link";
import { eq } from "drizzle-orm";
import { AlertTriangle, BellRing, CalendarCheck, CheckCircle2, CircleHelp, XCircle } from "lucide-react";
import { db, courses } from "@/db";
import { requireUser } from "@/lib/session";
import { attendanceAdvice, attendanceRisk, MIN_ATTENDANCE, type AttendanceStatus } from "@/lib/attendance";
import { ImportForm } from "@/components/import-form";
import { Badge, Card, CardHeader, PageHeader, Stat, cx } from "@/components/ui";
import { fmt } from "@/lib/time";
import { ActionButton } from "@/components/action-button";
import { importMarks, remindAttendance } from "../../actions";
import { GradesTabs } from "../tabs";

const ORDER: Record<AttendanceStatus, number> = { short: 0, risk: 1, safe: 2, unknown: 3 };

const STATUS: Record<AttendanceStatus, { label: string; tone: "urgent" | "watch" | "safe" | "plain"; icon: typeof XCircle; bar: string; row: string }> = {
  short: { label: "Short", tone: "urgent", icon: XCircle, bar: "bg-urgent", row: "bg-urgent-soft/50" },
  risk: { label: "At risk", tone: "watch", icon: AlertTriangle, bar: "bg-watch", row: "bg-watch-soft/50" },
  safe: { label: "Safe", tone: "safe", icon: CheckCircle2, bar: "bg-safe", row: "" },
  unknown: { label: "Not synced", tone: "plain", icon: CircleHelp, bar: "bg-ink-3", row: "" },
};

export default async function AttendancePage() {
  const user = await requireUser();
  const list = await db.query.courses.findMany({ where: eq(courses.userEmail, user.email) });
  const rows = list
    .map((c) => ({ ...c, risk: attendanceRisk(c) }))
    .sort((a, b) => ORDER[a.risk.status] - ORDER[b.risk.status] || (a.risk.percent ?? 101) - (b.risk.percent ?? 101));
  const known = rows.filter((r) => r.risk.status !== "unknown");
  const short = rows.filter((r) => r.risk.status === "short");
  const risk = rows.filter((r) => r.risk.status === "risk");
  const totals = known.filter((r) => r.held && r.attended != null);
  const overall = totals.length
    ? (100 * totals.reduce((t, r) => t + r.attended!, 0)) / totals.reduce((t, r) => t + r.held!, 0)
    : known.length
      ? known.reduce((t, r) => t + r.risk.percent!, 0) / known.length
      : null;
  const lastSync = known.length ? Math.max(...known.map((r) => r.updatedAt)) : null;

  return (
    <>
      <PageHeader
        eyebrow="Portal agent · Attendance Report"
        title="Attendance"
        lede={
          !known.length
            ? `Every subject's attendance, with the ones near or under the ${MIN_ATTENDANCE}% line called out.`
            : short.length
              ? `${short.length} ${short.length === 1 ? "subject is" : "subjects are"} under ${MIN_ATTENDANCE}%. ${risk.length ? `${risk.length} more ${risk.length === 1 ? "is" : "are"} close.` : ""}`
              : risk.length
                ? `Nothing is short yet, but ${risk.length} ${risk.length === 1 ? "subject is" : "subjects are"} close to the ${MIN_ATTENDANCE}% line.`
                : `Every subject is safely above ${MIN_ATTENDANCE}%.`
        }
        action={
          short.length + risk.length > 0 ? (
            <ActionButton action={remindAttendance} pending="Adding…">
              <BellRing size={15} aria-hidden /> Remind me on my calendar
            </ActionButton>
          ) : undefined
        }
      />
      <GradesTabs />

      {!known.length ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader eyebrow="Recommended" title="Sync your Attendance Report" />
            <div className="px-5 py-4 text-[14px] text-ink-2">
              <ol className="list-decimal space-y-1.5 pl-5">
                <li>
                  On portals.au.edu.pk, open <strong>Attendance Report</strong> from the menu.
                </li>
                <li>Press “Sync this page to Saathi”. All subjects are read at once, even if the table is split into pages.</li>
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
            <CardHeader eyebrow="Or" title="Paste the Attendance Report page" />
            <ImportForm action={importMarks} />
          </Card>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <Card className="grid grid-cols-2 divide-rule-2 md:grid-cols-4 md:divide-x">
            <Stat label="Overall" value={overall == null ? "—" : `${overall.toFixed(0)}%`} hint="across all subjects" />
            <Stat label="Short" value={short.length} hint={`under ${MIN_ATTENDANCE}%`} tone={short.length ? "urgent" : undefined} />
            <Stat label="At risk" value={risk.length} hint="2 or fewer absences left" tone={risk.length ? "watch" : undefined} />
            <Stat label="Safe" value={known.length - short.length - risk.length} hint={lastSync ? `synced ${fmt(lastSync, "d MMM, HH:mm")}` : undefined} tone="safe" />
          </Card>

          <Card>
            <CardHeader
              eyebrow="Every subject"
              title="Short and at-risk first"
              action={
                <span className="flex items-center gap-2 text-[12px] text-ink-3">
                  <span className="h-3 w-px bg-ink" aria-hidden /> {MIN_ATTENDANCE}% line
                </span>
              }
            />
            <ul className="divide-y divide-rule-2">
              {rows.map((r) => {
                const s = STATUS[r.risk.status];
                const Icon = s.icon;
                return (
                  <li key={r.code} className={cx("grid gap-3 px-5 py-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_104px] md:items-center md:gap-6", s.row)}>
                    <div className="min-w-0">
                      <p className="text-[15px] font-medium">{r.title}</p>
                      <p className="num truncate text-[11px] text-ink-3">{r.code}</p>
                      <p className={cx("mt-1 text-[13px]", r.risk.status === "short" ? "text-urgent" : r.risk.status === "risk" ? "text-watch" : "text-ink-2")}>
                        {attendanceAdvice(r.risk)}
                      </p>
                      {r.attendanceEventId && (
                        <p className="mt-1 inline-flex items-center gap-1.5 text-[12px] text-ink-3">
                          <CalendarCheck size={12} aria-hidden /> Reminder on your calendar every weekday morning until this is safe
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="display text-[28px] leading-none">{r.risk.percent == null ? "—" : `${r.risk.percent.toFixed(r.risk.percent % 1 ? 1 : 0)}%`}</span>
                        {r.held != null && r.attended != null && (
                          <span className="num text-[12px] text-ink-3">
                            {r.attended}/{r.held} classes
                          </span>
                        )}
                      </div>
                      <div
                        className="relative h-2 w-full rounded-full bg-rule-2"
                        role="img"
                        aria-label={`${r.risk.percent?.toFixed(0) ?? "unknown"}% attendance, ${MIN_ATTENDANCE}% required`}
                      >
                        <div className={cx("h-full rounded-full", s.bar)} style={{ width: `${Math.min(100, r.risk.percent ?? 0)}%` }} />
                        <span className="absolute -top-1 bottom-[-4px] w-px bg-ink" style={{ left: `${MIN_ATTENDANCE}%` }} aria-hidden />
                      </div>
                    </div>

                    <Badge tone={s.tone} className="justify-self-start md:justify-self-end">
                      <Icon size={12} className="mr-1" aria-hidden /> {s.label}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      )}
    </>
  );
}
