import { requireUser } from "@/lib/session";
import { appUrl } from "@/lib/google/auth";
import { ActionForm } from "@/components/action-form";
import { ActionButton } from "@/components/action-button";
import { Card, CardHeader, Field, PageHeader, cx, inputClass } from "@/components/ui";
import { rotateSyncToken, saveTarget } from "./actions";

export default async function SettingsPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader eyebrow="Settings" title="How Saathi works for you" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader eyebrow="Portal agent" title="Browser extension" />
          <div className="flex flex-col gap-4 px-5 py-5 text-[14px] text-ink-2">
            <p>
              The AU portal signs in with Google and reCAPTCHA, so Saathi never asks for your password. The extension sends only
              the page you are looking at when you press its button.
            </p>
            <ol className="list-decimal space-y-1.5 pl-5">
              <li>
                Open <code className="num">chrome://extensions</code>, turn on Developer mode, choose “Load unpacked” and pick the{" "}
                <code className="num">extension</code> folder of this project.
              </li>
              <li>Open the Saathi Sync popup and paste the two values below.</li>
              <li>On portals.au.edu.pk, open your marks, grades or attendance page and press “Sync this page to Saathi”.</li>
            </ol>
            <Field label="Saathi URL">
              <input readOnly value={appUrl()} className={cx(inputClass, "num")} />
            </Field>
            <Field label="Sync token" hint="Anyone with this token can send portal pages to your account.">
              <input readOnly value={user.syncToken} className={cx(inputClass, "num")} />
            </Field>
            <ActionButton action={rotateSyncToken} pending="Rotating…" variant="secondary">
              Generate a new token
            </ActionButton>
          </div>
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader eyebrow="Planner agent" title="Target percentage" />
            <ActionForm action={saveTarget} submit="Save" pending="Saving…" className="px-5 py-5" row>
              <Field label="Aim for at least" hint="Used to work out the marks you still need in each subject.">
                <input name="target" type="number" min={50} max={100} defaultValue={user.targetGrade} className={cx(inputClass, "w-28")} />
              </Field>
            </ActionForm>
          </Card>
          <Card>
            <CardHeader eyebrow="Google" title="Connected account" />
            <div className="px-5 py-5 text-[14px] text-ink-2">
              <p>
                Signed in as <strong>{user.email}</strong>. Saathi reads Classroom (read-only), adds events to your calendar, reads
                mail that mentions internships and sends only the applications you approve or allow with Autopilot.
              </p>
              <p className="mt-3 text-[13px] text-ink-3">
                Agents also run every morning at 7:00 and email you a digest. Revoke access any time at myaccount.google.com/permissions.
              </p>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
