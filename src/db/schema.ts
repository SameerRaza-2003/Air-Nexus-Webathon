import { sqliteTable, text, integer, real, primaryKey } from "drizzle-orm/sqlite-core";

const now = () => Date.now();

export const users = sqliteTable("users", {
  email: text("email").primaryKey(),
  name: text("name").notNull(),
  image: text("image"),
  domain: text("domain").notNull(),
  accessToken: text("access_token"),
  accessExpires: integer("access_expires"),
  refreshToken: text("refresh_token"),
  syncToken: text("sync_token").notNull(),
  cvName: text("cv_name"),
  cvText: text("cv_text"),
  cvPdf: text("cv_pdf"),
  autopilot: integer("autopilot", { mode: "boolean" }).notNull().default(false),
  autopilotThreshold: integer("autopilot_threshold").notNull().default(70),
  targetGrade: real("target_grade").notNull().default(80),
  lastDigestAt: integer("last_digest_at"),
  createdAt: integer("created_at").notNull().$defaultFn(now),
});

export type Kind = "assignment" | "quiz" | "project" | "exam" | "lab";

/**
 * Ids come from Classroom (`cw_<courseWorkId>`, `an_<courseId>_…`) and are the same for every
 * student in a class, so a deadline is only unique per user.
 */
export const deadlines = sqliteTable(
  "deadlines",
  {
    id: text("id").notNull(),
    userEmail: text("user_email").notNull(),
    source: text("source").$type<"classroom" | "announcement" | "portal" | "manual">().notNull(),
    courseName: text("course_name").notNull(),
    title: text("title").notNull(),
    kind: text("kind").$type<Kind>().notNull(),
    dueAt: integer("due_at").notNull(),
    link: text("link"),
    state: text("state").$type<"pending" | "submitted" | "late">().notNull().default("pending"),
    calendarEventId: text("calendar_event_id"),
    updatedAt: integer("updated_at").notNull().$defaultFn(now),
  },
  (t) => [primaryKey({ columns: [t.userEmail, t.id] })],
);

export type Assessment = { name: string; obtained: number | null; total: number; weight: number | null };

export const courses = sqliteTable(
  "courses",
  {
    userEmail: text("user_email").notNull(),
    code: text("code").notNull(),
    title: text("title").notNull(),
    creditHours: real("credit_hours").notNull().default(3),
    assessments: text("assessments", { mode: "json" }).$type<Assessment[]>().notNull().default([]),
    percent: real("percent"),
    grade: text("grade"),
    attendance: real("attendance"),
    /** Classes attended and classes held so far, from the Attendance Report. */
    attended: integer("attended"),
    held: integer("held"),
    /** Google Calendar event reminding the student while attendance is short or at risk. */
    attendanceEventId: text("attendance_event_id"),
    updatedAt: integer("updated_at").notNull().$defaultFn(now),
  },
  (t) => [primaryKey({ columns: [t.userEmail, t.code] })],
);

export const studyBlocks = sqliteTable("study_blocks", {
  id: text("id").primaryKey(),
  userEmail: text("user_email").notNull(),
  courseCode: text("course_code").notNull(),
  courseTitle: text("course_title").notNull(),
  start: integer("start").notNull(),
  end: integer("end").notNull(),
  reason: text("reason").notNull(),
  calendarEventId: text("calendar_event_id"),
});

export type Taste = {
  music: string[];
  films: string[];
  books: string[];
  sports: string[];
  hobbies: string[];
};

export type Links = Partial<Record<"spotify" | "letterboxd" | "strava" | "goodreads" | "instagram", string>>;

export const profiles = sqliteTable("profiles", {
  userEmail: text("user_email").primaryKey(),
  displayName: text("display_name").notNull(),
  domain: text("domain").notNull(),
  program: text("program"),
  semester: integer("semester"),
  bio: text("bio"),
  taste: text("taste", { mode: "json" }).$type<Taste>().notNull(),
  links: text("links", { mode: "json" }).$type<Links>().notNull().default({}),
  isDemo: integer("is_demo", { mode: "boolean" }).notNull().default(false),
  updatedAt: integer("updated_at").notNull().$defaultFn(now),
});

export const connections = sqliteTable(
  "connections",
  {
    from: text("from_email").notNull(),
    to: text("to_email").notNull(),
    status: text("status").$type<"pending" | "accepted">().notNull().default("pending"),
    note: text("note"),
    createdAt: integer("created_at").notNull().$defaultFn(now),
  },
  (t) => [primaryKey({ columns: [t.from, t.to] })],
);

export type InternshipStatus = "queued" | "applied" | "notified" | "skipped" | "failed";

export const internships = sqliteTable("internships", {
  id: text("id").primaryKey(),
  userEmail: text("user_email").notNull(),
  gmailId: text("gmail_id").notNull(),
  threadId: text("thread_id"),
  receivedAt: integer("received_at").notNull(),
  fromAddr: text("from_addr").notNull(),
  subject: text("subject").notNull(),
  company: text("company").notNull(),
  role: text("role").notNull(),
  applyMethod: text("apply_method").$type<"email_cv" | "link" | "other">().notNull(),
  applyTo: text("apply_to"),
  applyLink: text("apply_link"),
  deadline: integer("deadline"),
  requirements: text("requirements", { mode: "json" }).$type<string[]>().notNull().default([]),
  score: integer("score"),
  reasons: text("reasons", { mode: "json" }).$type<string[]>().notNull().default([]),
  draftSubject: text("draft_subject"),
  draftBody: text("draft_body"),
  status: text("status").$type<InternshipStatus>().notNull(),
  appliedAt: integer("applied_at"),
});

export const agentRuns = sqliteTable("agent_runs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userEmail: text("user_email").notNull(),
  agent: text("agent").notNull(),
  summary: text("summary").notNull(),
  tone: text("tone").$type<"urgent" | "watch" | "safe" | "note" | "plain">().notNull().default("plain"),
  createdAt: integer("created_at").notNull().$defaultFn(now),
});

export type SemesterCourse = { title: string; creditHours: number; grade: string; gradePoints: number | null };
export type Semester = { number: number | null; term: string; sgpa: number | null; cgpa: number | null; courses: SemesterCourse[] };

/** Past semesters from the portal's Grade Report, one row per student. */
export const transcripts = sqliteTable("transcripts", {
  userEmail: text("user_email").primaryKey(),
  semesters: text("semesters", { mode: "json" }).$type<Semester[]>().notNull().default([]),
  updatedAt: integer("updated_at").notNull().$defaultFn(now),
});

/** Communities (societies, clubs) a student has marked as interested. */
export const communityInterests = sqliteTable(
  "community_interests",
  {
    userEmail: text("user_email").notNull(),
    communityId: text("community_id").notNull(),
    createdAt: integer("created_at").notNull().$defaultFn(now),
  },
  (t) => [primaryKey({ columns: [t.userEmail, t.communityId] })],
);

export type Profile = typeof profiles.$inferSelect;
