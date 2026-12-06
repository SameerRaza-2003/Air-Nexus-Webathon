import type { Profile } from "@/db";
import type { User } from "@/lib/session";
import { CATEGORIES, type Category } from "@/agents/hamkhayal";
import { ActionForm } from "@/components/action-form";
import { Card, CardHeader, Field, cx, inputClass, textareaClass } from "@/components/ui";
import { parseActivity } from "@/lib/taste-sources";
import { saveProfile } from "./actions";
import { META } from "./match-card";
import { TasteSources, type SourceData } from "./sources";

function sourceData(me: { taste: Record<Category, string[]>; links: SourceData["links"] } | undefined): SourceData {
  const t = me?.taste;
  return {
    links: me?.links ?? {},
    top: { spotify: t?.music.slice(0, 5) ?? [], letterboxd: t?.films.slice(0, 5) ?? [], goodreads: t?.books.slice(0, 5) ?? [] },
    activities: (t?.sports ?? [])
      .map((raw) => ({ raw, parsed: parseActivity(raw) }))
      .filter((a) => a.parsed)
      .slice(0, 4)
      .map(({ raw, parsed }) => ({ raw, ...parsed! })),
  };
}

/** The app cards (connect or type in) and the full profile form. */
export function ProfileEditor({ me, user }: { me: Profile | undefined; user: User }) {
  return (
    <div className="flex flex-col gap-6">
      <div id="apps">
        <p className="eyebrow mb-1">Your apps</p>
        <h2 className="mb-3 text-[15px] font-semibold tracking-tight">Connect an account, or type in your favourites</h2>
        <TasteSources data={sourceData(me)} />
      </div>

      <Card id="details">
        <CardHeader eyebrow="Edit" title="Profile details" />
        <ActionForm action={saveProfile} submit="Save profile" pending="Saving…" variant="primary" className="px-5 py-5">
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_90px]">
            <Field label="Display name">
              <input name="displayName" className={inputClass} defaultValue={me?.displayName ?? user.name} />
            </Field>
            <Field label="Program">
              <input name="program" className={inputClass} defaultValue={me?.program ?? ""} placeholder="BS Computer Science" />
            </Field>
            <Field label="Semester">
              <input name="semester" type="number" min={1} max={12} className={inputClass} defaultValue={me?.semester ?? ""} />
            </Field>
          </div>
          <Field label="A line about you">
            <input name="bio" className={inputClass} defaultValue={me?.bio ?? ""} placeholder="Sunday runs, Coke Studio on repeat, looking for a chess partner" />
          </Field>
          {CATEGORIES.map((c) => (
            <Field key={c} label={META[c].label} hint={`${META[c].hint}. Separate with commas.`}>
              <textarea key={me?.taste[c].join("|")} name={c} className={cx(textareaClass, "min-h-16")} defaultValue={me?.taste[c].join(", ") ?? ""} />
            </Field>
          ))}
          <Field label="Instagram (shown only to connections)" hint="Spotify, Letterboxd, Goodreads and Strava are linked from their cards above.">
            <input key={me?.links.instagram} name="link_instagram" className={inputClass} defaultValue={me?.links.instagram ?? ""} placeholder="instagram.com/yourname" />
          </Field>
        </ActionForm>
      </Card>
    </div>
  );
}
