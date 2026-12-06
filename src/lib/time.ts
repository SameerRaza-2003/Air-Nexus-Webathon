import { differenceInCalendarDays, formatDistanceToNowStrict } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import type { Tone } from "@/components/ui";

export const TZ = "Asia/Karachi";

export const fmt = (ms: number, pattern: string) => formatInTimeZone(ms, TZ, pattern);

export function dayKey(ms: number) {
  return fmt(ms, "yyyy-MM-dd");
}

export function daysUntil(ms: number) {
  const now = new Date(fmt(Date.now(), "yyyy-MM-dd'T'00:00:00"));
  const then = new Date(fmt(ms, "yyyy-MM-dd'T'00:00:00"));
  return differenceInCalendarDays(then, now);
}

export function relative(ms: number) {
  const d = daysUntil(ms);
  if (ms < Date.now()) return `${formatDistanceToNowStrict(ms)} ago`;
  if (d === 0) return `today, ${fmt(ms, "h:mm a")}`;
  if (d === 1) return `tomorrow, ${fmt(ms, "h:mm a")}`;
  if (d < 7) return `${fmt(ms, "EEEE, h:mm a")}`;
  return fmt(ms, "EEE d MMM");
}

export function urgencyTone(dueAt: number, state: string): Tone {
  if (state === "submitted") return "safe";
  const hours = (dueAt - Date.now()) / 3_600_000;
  if (hours < 0 || hours < 24) return "urgent";
  if (hours < 72) return "watch";
  return "plain";
}
