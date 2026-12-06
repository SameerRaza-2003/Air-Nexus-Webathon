import "server-only";
import { and, eq } from "drizzle-orm";
import { db, courses } from "@/db";
import { upsertEvent, deleteEvent } from "@/lib/google/calendar";
import { appUrl } from "@/lib/google/auth";
import { attendanceAdvice, attendanceRisk } from "@/lib/attendance";
import { fmt } from "@/lib/time";
import { logRun } from "./log";

const DAY = 86_400_000;
const REMIND_AT = "08:00";
const EVENT_MINUTES = 15;

/** 8:00 am Pakistan time on the next weekday that is still ahead of us (today if it is early enough). */
export function nextReminderSlot(now = Date.now()) {
  for (let d = 0; d < 8; d++) {
    const t = now + d * DAY;
    const weekday = Number(fmt(t, "i")); // 1 = Monday … 7 = Sunday
    const at = Date.parse(`${fmt(t, "yyyy-MM-dd")}T${REMIND_AT}:00+05:00`);
    if (weekday <= 5 && at - now > 15 * 60_000) return at;
  }
  return now + DAY;
}

/**
 * Keeps one calendar reminder per short or at-risk subject, moved to the next weekday morning on every run
 * (so it repeats daily until attendance recovers), and removes it once the subject is safe again.
 */
export async function syncAttendanceReminders(email: string) {
  const list = await db.query.courses.findMany({ where: eq(courses.userEmail, email) });
  const start = nextReminderSlot();
  const added: string[] = [];
  const kept: string[] = [];
  const removed: string[] = [];

  for (const c of list) {
    const risk = attendanceRisk(c);
    const where = and(eq(courses.userEmail, email), eq(courses.code, c.code));
    if (risk.status === "short" || risk.status === "risk") {
      const short = risk.status === "short";
      const id = await upsertEvent(
        email,
        {
          janusId: `att_${c.code}`,
          summary: `${short ? "Attendance short" : "Attendance at risk"}: ${c.title} (${risk.percent!.toFixed(0)}%)`,
          description: `${attendanceAdvice(risk)}${c.held != null ? `\n\nSo far: ${c.attended}/${c.held} classes.` : ""}\n\nSaathi: ${appUrl()}/grades/attendance`,
          start,
          end: start + EVENT_MINUTES * 60_000,
          colorId: short ? "11" : "5",
          reminders: short ? [0, 12 * 60] : [0],
        },
        c.attendanceEventId,
      );
      if (id !== c.attendanceEventId) await db.update(courses).set({ attendanceEventId: id }).where(where);
      (c.attendanceEventId ? kept : added).push(c.title);
    } else if (c.attendanceEventId) {
      await deleteEvent(email, c.attendanceEventId);
      await db.update(courses).set({ attendanceEventId: null }).where(where);
      removed.push(c.title);
    }
  }

  if (added.length || removed.length) {
    await logRun(
      email,
      "Alerts",
      [
        added.length && `Put attendance reminders on your calendar for ${added.join(", ")} (${fmt(start, "EEE d MMM, h:mm a")}).`,
        removed.length && `Removed reminders for ${removed.join(", ")}: back above the line.`,
      ]
        .filter(Boolean)
        .join(" "),
      added.length ? "watch" : "safe",
    );
  }
  return { added, kept, removed, at: start };
}
