/** Air University bars students from the final below 75% attendance. */
export const MIN_ATTENDANCE = 75;
/** Flag a course as at risk when this many absences or fewer are left before dropping under the line. */
export const AT_RISK_MISSES = 2;

export type AttendanceStatus = "short" | "risk" | "safe" | "unknown";

export type AttendanceRisk = {
  status: AttendanceStatus;
  percent: number | null;
  /** Classes you can still miss in a row and stay at or above 75%. */
  canMiss: number | null;
  /** Classes you must attend in a row to get back to 75%. */
  mustAttend: number | null;
};

export function attendanceRisk(c: { attendance: number | null; attended?: number | null; held?: number | null }): AttendanceRisk {
  const counts = c.held != null && c.held > 0 && c.attended != null;
  const percent = c.attendance ?? (counts ? (100 * c.attended!) / c.held! : null);
  if (percent == null) return { status: "unknown", percent: null, canMiss: null, mustAttend: null };

  const r = MIN_ATTENDANCE / 100;
  // attended / (held + k) >= r  ->  k <= attended / r - held
  const canMiss = counts ? Math.max(0, Math.floor(c.attended! / r - c.held! + 1e-9)) : null;
  // (attended + n) / (held + n) >= r  ->  n >= (r * held - attended) / (1 - r)
  const mustAttend = counts && percent < MIN_ATTENDANCE ? Math.ceil((r * c.held! - c.attended!) / (1 - r) - 1e-9) : null;

  const status: AttendanceStatus =
    percent < MIN_ATTENDANCE ? "short" : canMiss != null ? (canMiss <= AT_RISK_MISSES ? "risk" : "safe") : percent < 80 ? "risk" : "safe";
  return { status, percent, canMiss, mustAttend };
}

/** One line telling the student what to do. */
export function attendanceAdvice(r: AttendanceRisk) {
  if (r.status === "short")
    return r.mustAttend != null
      ? `Short. Attend the next ${r.mustAttend} class${r.mustAttend === 1 ? "" : "es"} in a row to get back to ${MIN_ATTENDANCE}%.`
      : `Below ${MIN_ATTENDANCE}%. You risk being barred from the final.`;
  if (r.status === "risk")
    return r.canMiss != null
      ? r.canMiss === 0
        ? `One more absence takes you under ${MIN_ATTENDANCE}%.`
        : `Only ${r.canMiss} more absence${r.canMiss === 1 ? "" : "s"} before you drop under ${MIN_ATTENDANCE}%.`
      : `Close to the ${MIN_ATTENDANCE}% line. Avoid missing the next classes.`;
  if (r.status === "safe") return r.canMiss != null ? `You can miss ${r.canMiss} more and stay above ${MIN_ATTENDANCE}%.` : "Comfortably above the line.";
  return "No attendance synced yet.";
}
