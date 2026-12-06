import "server-only";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { extractText, getDocumentProxy } from "unpdf";
import { db, internships, users } from "@/db";
import { searchMessages, getMessage, sendMail } from "@/lib/google/gmail";
import { extract } from "@/lib/llm";
import { logRun } from "./log";

const QUERY =
  'newer_than:45d (internship OR internships OR intern OR "summer program" OR trainee OR "graduate program") -category:promotions -from:me';

export async function saveCv(email: string, file: File) {
  const bytes = Buffer.from(await file.arrayBuffer());
  const cvPdf = bytes.toString("base64");
  // pdf.js takes ownership of (detaches) the buffer it is given, so hand it a copy.
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  const { text } = await extractText(pdf, { mergePages: true });
  const clean = text.replace(/\s+\n/g, "\n").replace(/[ \t]+/g, " ").trim();
  if (clean.length < 200) throw new Error("Could not read text from that PDF. Export your CV as a text-based PDF.");
  if (!cvPdf) throw new Error("The PDF came through empty. Try uploading it again.");
  await db
    .update(users)
    .set({ cvName: file.name, cvText: clean.slice(0, 20_000), cvPdf })
    .where(eq(users.email, email));
  await logRun(email, "Internships", `Read your CV (${file.name}, ${clean.split(/\s+/).length} words). New listings will be matched against it.`, "note");
}

const analysisSchema = z.object({
  isInternship: z.boolean().describe("True only if this mail advertises an internship, trainee or graduate program the reader could apply to"),
  company: z.string(),
  role: z.string(),
  applyMethod: z
    .enum(["email_cv", "link", "other"])
    .describe("email_cv: the mail says to send a CV/resume to an email address. link: apply through a form or website. other: anything else"),
  applyTo: z.string().nullable().describe("The email address to send the CV to, when applyMethod is email_cv"),
  applyLink: z.string().nullable().describe("Application form or website URL, if any"),
  deadline: z.string().nullable().describe("Application deadline as ISO date, if stated"),
  requirements: z.array(z.string()).describe("Up to 5 concrete requirements: skills, degree year, location"),
  score: z.number().describe("0-100: how well the CV fits the requirements. Be strict; 70+ means clearly qualified"),
  reasons: z.array(z.string()).describe("Exactly 3 short, specific reasons citing the CV and the listing, e.g. 'Has React project (Saathi) matching their Next.js stack'"),
  draftSubject: z.string().describe("Email subject, e.g. 'Application: Software Engineering Intern — Ali Raza, BSCS Air University'"),
  draftBody: z
    .string()
    .describe(
      "Plain-text application email, max 120 words. Greeting, one sentence on who the student is, two sentences linking specific CV items to the role, one line saying the CV is attached, sign-off with name. No clichés like 'I am writing to express my keen interest', no exclamation marks, no buzzwords.",
    ),
});

export async function runInternshipAgent(email: string) {
  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!user) throw new Error("Unknown user");
  if (!user.cvText) {
    await logRun(email, "Internships", "Skipped: upload your CV first so listings can be matched.", "watch");
    return { scanned: 0, found: 0, applied: 0 };
  }

  const hits = await searchMessages(email, QUERY, 25);
  const seen = new Set(
    (await db.query.internships.findMany({ where: eq(internships.userEmail, email), columns: { gmailId: true } })).map((r) => r.gmailId),
  );
  const fresh = hits.filter((h) => !seen.has(h.id)).slice(0, 12);

  let found = 0;
  let applied = 0;
  let notified = 0;
  for (const h of fresh) {
    const msg = await getMessage(email, h.id);
    const a = await extract({
      schema: analysisSchema,
      system:
        "You screen emails in a Pakistani university student's inbox for internship opportunities, compare each to the student's CV and draft a short application when the listing asks for a CV by email. Never invent an apply address or link that is not in the email.",
      prompt: `STUDENT: ${user.name} <${user.email}>\n\nCV:\n${user.cvText.slice(0, 8000)}\n\n=====\nEMAIL\nFrom: ${msg.from}\nSubject: ${msg.subject}\nDate: ${new Date(msg.receivedAt).toISOString()}\n\n${msg.body.slice(0, 8000)}`,
    });

    const id = `in_${msg.id}`;
    if (!a.isInternship) {
      await db
        .insert(internships)
        .values({ id, userEmail: email, gmailId: msg.id, threadId: msg.threadId, receivedAt: msg.receivedAt, fromAddr: msg.from, subject: msg.subject, company: a.company || "—", role: a.role || "—", applyMethod: "other", status: "skipped" })
        .onConflictDoNothing();
      continue;
    }
    found++;
    const applyTo = a.applyMethod === "email_cv" && a.applyTo && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a.applyTo) ? a.applyTo : null;
    const method = a.applyMethod === "email_cv" && !applyTo ? "other" : a.applyMethod;
    const deadline = a.deadline ? Date.parse(a.deadline) : NaN;
    const score = Math.max(0, Math.min(100, Math.round(a.score)));

    await db
      .insert(internships)
      .values({
        id,
        userEmail: email,
        gmailId: msg.id,
        threadId: msg.threadId,
        receivedAt: msg.receivedAt,
        fromAddr: msg.from,
        subject: msg.subject,
        company: a.company,
        role: a.role,
        applyMethod: method,
        applyTo,
        applyLink: a.applyLink,
        deadline: Number.isFinite(deadline) ? deadline : null,
        requirements: a.requirements.slice(0, 5),
        score,
        reasons: a.reasons.slice(0, 3),
        draftSubject: method === "email_cv" ? a.draftSubject : null,
        draftBody: method === "email_cv" ? a.draftBody : null,
        status: method === "email_cv" ? "queued" : "notified",
      })
      .onConflictDoNothing();

    if (method === "email_cv" && user.autopilot && score >= user.autopilotThreshold) {
      await sendApplication(email, id);
      applied++;
    } else if (method !== "email_cv") {
      notified++;
    }
  }

  await logRun(
    email,
    "Internships",
    `Scanned ${fresh.length} new emails: ${found} internships. ` +
      (applied ? `Applied to ${applied} automatically. ` : "") +
      (found - applied - notified > 0 ? `${found - applied - notified} drafted and waiting for your approval. ` : "") +
      (notified ? `${notified} need a form or website, so you've been notified.` : ""),
    applied ? "safe" : found ? "note" : "plain",
  );
  return { scanned: fresh.length, found, applied };
}

export async function sendApplication(email: string, id: string) {
  const [user, row] = await Promise.all([
    db.query.users.findFirst({ where: eq(users.email, email) }),
    db.query.internships.findFirst({ where: and(eq(internships.id, id), eq(internships.userEmail, email)) }),
  ]);
  if (!user || !row) throw new Error("Listing not found");
  if (row.status === "applied") return;
  if (!row.applyTo || !row.draftSubject || !row.draftBody) throw new Error("This listing has no email address to apply to.");
  if (!user.cvPdf) {
    throw new Error(user.cvText ? "Your CV file was not stored. Press \"Replace CV\" and upload it again." : "Upload your CV first.");
  }

  try {
    await sendMail(email, {
      to: row.applyTo,
      subject: row.draftSubject,
      text: row.draftBody,
      attachment: { filename: user.cvName ?? "CV.pdf", mimeType: "application/pdf", base64: user.cvPdf },
    });
  } catch (err) {
    await db.update(internships).set({ status: "failed" }).where(eq(internships.id, id));
    throw err;
  }
  await db.update(internships).set({ status: "applied", appliedAt: Date.now() }).where(eq(internships.id, id));
  await logRun(email, "Internships", `Applied to ${row.company} (${row.role}) at ${row.applyTo} with your CV attached. Match ${row.score}%.`, "safe");
}
