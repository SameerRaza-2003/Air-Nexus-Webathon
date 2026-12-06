import { and, desc, eq, ne } from "drizzle-orm";
import { FileText, ExternalLink, Mail } from "lucide-react";
import { db, internships } from "@/db";
import { requireUser } from "@/lib/session";
import { ActionButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { Badge, Card, CardHeader, Empty, Field, PageHeader, cx, inputClass, textareaClass, type Tone } from "@/components/ui";
import { fmt, relative } from "@/lib/time";
import { uploadCv, scanInbox, approveAndSend, skipListing, saveAutopilot } from "./actions";

const STATUS: Record<string, { label: string; tone: Tone }> = {
  queued: { label: "awaiting approval", tone: "watch" },
  applied: { label: "applied", tone: "safe" },
  notified: { label: "apply via link", tone: "note" },
  failed: { label: "send failed", tone: "urgent" },
  skipped: { label: "skipped", tone: "plain" },
};

function scoreTone(s: number | null) {
  if (s == null) return "text-ink-3";
  return s >= 70 ? "text-safe" : s >= 45 ? "text-watch" : "text-ink-3";
}

export default async function InternshipsPage() {
  const user = await requireUser();
  const rows = await db.query.internships.findMany({
    where: and(eq(internships.userEmail, user.email), ne(internships.status, "skipped")),
    orderBy: [desc(internships.score), desc(internships.receivedAt)],
  });
  const applied = rows.filter((r) => r.status === "applied").length;
  const waiting = rows.filter((r) => r.status === "queued").length;

  return (
    <>
      <PageHeader
        eyebrow="Internships agent · Gmail"
        title="Opportunities, handled"
        lede="Reads internship mail in your student inbox, scores each listing against your CV and writes a short, specific application. When a listing only asks for a CV by email, it can send it for you."
        action={
          <ActionButton action={scanInbox} pending="Reading inbox…">
            <Mail size={15} aria-hidden /> Scan inbox
          </ActionButton>
        }
      />

      <div className="mb-8 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader eyebrow="Matched against" title="Your CV" />
          <div className="flex flex-col gap-4 px-5 py-5">
            {user.cvName ? (
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-md border border-rule bg-paper">
                  <FileText size={18} aria-hidden />
                </span>
                <div>
                  <p className="text-[14px] font-medium">{user.cvName}</p>
                  <p className="text-[12px] text-ink-3">{user.cvText?.split(/\s+/).length ?? 0} words read</p>
                </div>
              </div>
            ) : (
              <p className="text-[14px] text-ink-2">Upload a PDF. Saathi reads it once and attaches it to applications.</p>
            )}
            <ActionForm action={uploadCv} submit={user.cvName ? "Replace CV" : "Upload CV"} pending="Reading CV…" row>
              <input
                type="file"
                name="cv"
                accept="application/pdf"
                aria-label="CV PDF"
                className="h-10 min-w-0 flex-1 text-[13px] file:mr-3 file:h-10 file:rounded-md file:border file:border-rule file:bg-paper file:px-3"
              />
            </ActionForm>
          </div>
        </Card>

        <Card>
          <CardHeader eyebrow="Autopilot" title={user.autopilot ? `On · applies at ${user.autopilotThreshold}%+` : "Off · you approve each one"} />
          <ActionForm action={saveAutopilot} submit="Save" pending="Saving…" className="px-5 py-5">
            <label className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" name="autopilot" defaultChecked={user.autopilot} className="mt-1 size-4 accent-[#17140f]" />
              <span className="text-[14px] text-ink-2">
                Apply by myself when a listing asks for a CV by email and the match is at least the threshold. Listings with forms or
                websites are never submitted, only flagged.
              </span>
            </label>
            <Field label="Match threshold" hint="Between 40 and 95.">
              <input name="threshold" type="number" min={40} max={95} defaultValue={user.autopilotThreshold} className={cx(inputClass, "w-28")} />
            </Field>
          </ActionForm>
        </Card>
      </div>

      <Card>
        <CardHeader
          eyebrow={`${rows.length} listings · ${applied} applied · ${waiting} waiting`}
          title="From your inbox"
        />
        {rows.length === 0 ? (
          <Empty title="No listings yet">
            {user.cvName ? "Press “Scan inbox”. It reads the last 45 days of mail that mentions internships." : "Upload your CV, then scan your inbox."}
          </Empty>
        ) : (
          <ul className="divide-y divide-rule-2">
            {rows.map((r) => (
              <li key={r.id} className="px-5 py-5">
                <div className="grid gap-4 md:grid-cols-[72px_1fr_auto]">
                  <div>
                    <p className={cx("display text-[38px] leading-none", scoreTone(r.score))}>{r.score ?? "—"}</p>
                    <p className="eyebrow mt-1">match</p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[16px] font-semibold">
                      {r.role} <span className="font-normal text-ink-3">at</span> {r.company}
                    </p>
                    <p className="mt-0.5 truncate text-[13px] text-ink-3">
                      {r.subject} · received {fmt(r.receivedAt, "d MMM")}
                      {r.deadline && <> · <span className={r.deadline < Date.now() + 3 * 86_400_000 ? "text-urgent" : ""}>apply by {relative(r.deadline)}</span></>}
                    </p>
                    {r.reasons.length > 0 && (
                      <ul className="mt-3 flex flex-col gap-1 text-[14px] text-ink-2">
                        {r.reasons.map((x) => (
                          <li key={x} className="flex gap-2">
                            <span className="text-ink-3" aria-hidden>
                              —
                            </span>
                            {x}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="flex flex-col items-start gap-2 md:items-end">
                    <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>
                    {r.status === "applied" && r.appliedAt && <span className="num text-[12px] text-ink-3">{fmt(r.appliedAt, "d MMM HH:mm")}</span>}
                    {r.applyLink && (
                      <a href={r.applyLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[13px] underline-offset-4 hover:underline">
                        Open application <ExternalLink size={12} aria-hidden />
                      </a>
                    )}
                  </div>
                </div>

                {(r.status === "queued" || r.status === "failed") && r.draftBody && (
                  <details className="mt-4 rounded-md border border-rule bg-paper open:pb-1" open={r.status === "queued" && (r.score ?? 0) >= 60}>
                    <summary className="cursor-pointer px-4 py-3 text-[13px] font-medium text-ink-2">
                      Draft to {r.applyTo} · review and send
                    </summary>
                    <ActionForm action={approveAndSend} submit="Send with CV attached" pending="Sending…" variant="primary" className="px-4 pb-3">
                      <input type="hidden" name="id" value={r.id} />
                      <Field label="Subject">
                        <input name="subject" className={inputClass} defaultValue={r.draftSubject ?? ""} />
                      </Field>
                      <Field label="Message">
                        <textarea name="body" className={cx(textareaClass, "min-h-44")} defaultValue={r.draftBody} />
                      </Field>
                    </ActionForm>
                    <ActionForm action={skipListing} submit="Not interested" pending="…" variant="ghost" className="px-4 pb-2">
                      <input type="hidden" name="id" value={r.id} />
                    </ActionForm>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
