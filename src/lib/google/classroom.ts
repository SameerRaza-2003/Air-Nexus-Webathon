import "server-only";
import { gfetch } from "./auth";

const BASE = "https://classroom.googleapis.com/v1";

export type Course = { id: string; name: string; section?: string; alternateLink?: string };
export type CourseWork = {
  id: string;
  courseId: string;
  title: string;
  description?: string;
  workType?: "ASSIGNMENT" | "SHORT_ANSWER_QUESTION" | "MULTIPLE_CHOICE_QUESTION";
  dueDate?: { year: number; month: number; day: number };
  dueTime?: { hours?: number; minutes?: number };
  alternateLink?: string;
  maxPoints?: number;
};
export type Submission = {
  courseWorkId: string;
  state: "NEW" | "CREATED" | "TURNED_IN" | "RETURNED" | "RECLAIMED_BY_STUDENT";
  late?: boolean;
};
export type Announcement = { id: string; text?: string; creationTime: string; alternateLink?: string };

export async function listCourses(email: string) {
  const r = await gfetch<{ courses?: Course[] }>(email, `${BASE}/courses?studentId=me&courseStates=ACTIVE&pageSize=40`);
  return r.courses ?? [];
}

export async function listCourseWork(email: string, courseId: string) {
  const r = await gfetch<{ courseWork?: CourseWork[] }>(
    email,
    `${BASE}/courses/${courseId}/courseWork?orderBy=dueDate%20desc&pageSize=40`,
  );
  return r.courseWork ?? [];
}

export async function listMySubmissions(email: string, courseId: string) {
  const r = await gfetch<{ studentSubmissions?: Submission[] }>(
    email,
    `${BASE}/courses/${courseId}/courseWork/-/studentSubmissions?userId=me&pageSize=100`,
  );
  return r.studentSubmissions ?? [];
}

export async function listAnnouncements(email: string, courseId: string) {
  const r = await gfetch<{ announcements?: Announcement[] }>(
    email,
    `${BASE}/courses/${courseId}/announcements?pageSize=12&orderBy=updateTime%20desc`,
  );
  return r.announcements ?? [];
}

/** Classroom due dates are given in UTC. */
export function dueToEpoch(cw: CourseWork): number | null {
  if (!cw.dueDate) return null;
  const { year, month, day } = cw.dueDate;
  const h = cw.dueTime?.hours ?? 18;
  const m = cw.dueTime?.minutes ?? 59;
  return Date.UTC(year, month - 1, day, h, m);
}
