import "server-only";
import { and, asc, eq, gte, ne } from "drizzle-orm";
import { db, deadlines, courses, users } from "@/db";
import { sendMail } from "@/lib/google/gmail";
import { fmt, relative } from "@/lib/time";
import { attendanceAdvice, attendanceRisk } from "@/lib/attendance";
import { logRun } from "./log";

export type Alert = {
  id: string;
  level: "urgent" | "watch";
  title: string;
  detail: string;
  href?: string;
};

const HOUR = 3_600_000;

export async function computeAlerts(email: string): Promise<Alert[]> {
  const [due, subjects] = await Promise.all([
    db.query.deadlines.findMany({
      where: and(eq(deadlines.userEmail, email), ne(deadlines.state, "submitted"), gte(deadlines.dueAt, Date.now() - 7 * 24 * HOUR)),
      orderBy: asc(deadlines.dueAt),
    }),
    db.query.courses.findMany({ where: eq(courses.userEmail, email) }),
  ]);

  const alerts: Alert[] = [];
  for (const d of due) {
    const h = (d.dueAt - Date.now()) / HOUR;
    const label = d.kind === "exam" ? "Exam" : d.kind === "quiz" ? "Quiz" : d.kind === "project" ? "Project" : "Assignment";
    if (h < 0) {
      alerts.push({ id: d.id, level: "urgent", title: `${label} overdue: ${d.title}`, detail: `${d.courseName} · was due ${relative(d.dueAt)}`, href: d.link ?? undefined });
    } else if (h < 24) {
      alerts.push({ id: d.id, level: "urgent", title: `${label} ${relative(d.dueAt)}: ${d.title}`, detail: `${d.courseName} · not submitted yet`, href: d.link ?? undefined });
    } else if (h < 72 || ((d.kind === "exam" || d.kind === "quiz") && h < 7 * 24)) {
      alerts.push({ id: d.id, level: "watch", title: `${label} ${relative(d.dueAt)}: ${d.title}`, detail: d.courseName, href: d.link ?? undefined });
    }
  }
  for (const c of subjects) {
    const risk = attendanceRisk(c);
    if (risk.status === "short" || risk.status === "risk") {
      alerts.push({
        id: `att_${c.code}`,
        level: risk.status === "short" ? "urgent" : "watch",
        title: `Attendance ${risk.percent!.toFixed(0)}% in ${c.title}`,
        detail: attendanceAdvice(risk),
        href: "/grades/attendance",
      });
    }
  }
  return alerts;
}

function digestHtml(name: string, alerts: Alert[], upcoming: { title: string; course: string; when: string }[]) {
  const row = (a: Alert) =>
    `<tr><td style="padding:10px 0;border-bottom:1px solid #e9e4da"><div style="font:600 15px/1.4 Georgia,serif;color:${a.level === "urgent" ? "#b93d0c" : "#8a5a06"}">${a.title}</div><div style="font:13px/1.4 -apple-system,Segoe UI,sans-serif;color:#6f675b">${a.detail}</div></td></tr>`;
  const up = upcoming
    .map((u) => `<tr><td style="padding:6px 0;font:14px -apple-system,Segoe UI,sans-serif;color:#17140f">${u.title} <span style="color:#6f675b">· ${u.course}</span></td><td style="padding:6px 0;text-align:right;font:12px ui-monospace,monospace;color:#4a443b">${u.when}</td></tr>`)
    .join("");
  return `<div style="background:#f5f2ec;padding:32px 16px"><div style="max-width:560px;margin:0 auto;background:#fbf9f5;border:1px solid #ddd6ca;border-radius:10px;padding:28px">
<div style="font:11px ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:#6f675b">Saathi · ${fmt(Date.now(), "EEEE d MMMM")}</div>
<h1 style="font:400 32px/1.1 Georgia,serif;color:#17140f;margin:10px 0 18px">Good morning, ${name.split(" ")[0]}.</h1>
${alerts.length ? `<table style="width:100%;border-collapse:collapse">${alerts.map(row).join("")}</table>` : `<p style="font:14px sans-serif;color:#2f5d3a">Nothing urgent today.</p>`}
${up ? `<h2 style="font:400 20px Georgia,serif;margin:24px 0 6px;color:#17140f">Later this week</h2><table style="width:100%;border-collapse:collapse">${up}</table>` : ""}
</div></div>`;
}

export async function sendDigest(email: string) {
  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!user) throw new Error("Unknown user");
  const alerts = await computeAlerts(email);
  const urgentIds = new Set(alerts.map((a) => a.id));
  const upcoming = (
    await db.query.deadlines.findMany({
      where: and(eq(deadlines.userEmail, email), ne(deadlines.state, "submitted"), gte(deadlines.dueAt, Date.now())),
      orderBy: asc(deadlines.dueAt),
      limit: 12,
    })
  )
    .filter((d) => !urgentIds.has(d.id) && d.dueAt < Date.now() + 7 * 24 * HOUR)
    .map((d) => ({ title: d.title, course: d.courseName, when: fmt(d.dueAt, "EEE d MMM, h:mm a") }));

  const urgent = alerts.filter((a) => a.level === "urgent").length;
  await sendMail(email, {
    to: email,
    subject: urgent ? `Saathi: ${urgent} thing${urgent > 1 ? "s" : ""} need you today` : "Saathi: your week at a glance",
    html: digestHtml(user.name, alerts, upcoming),
  });
  await db.update(users).set({ lastDigestAt: Date.now() }).where(eq(users.email, email));
  await logRun(email, "Alerts", `Sent your digest: ${urgent} urgent, ${alerts.length - urgent} to watch, ${upcoming.length} later this week.`, urgent ? "urgent" : "safe");
  return { urgent, total: alerts.length };
}
