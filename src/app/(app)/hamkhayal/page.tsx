import { eq } from "drizzle-orm";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { db, profiles } from "@/db";
import { requireUser } from "@/lib/session";
import { CATEGORIES, findMatches, needsDemo, seedDemo, type Category } from "@/agents/hamkhayal";
import { ActionForm } from "@/components/action-form";
import { ActionButton } from "@/components/action-button";
import { Card, CardHeader, Empty, Field, PageHeader, cx, inputClass, textareaClass } from "@/components/ui";
import { parseActivity } from "@/lib/taste-sources";
import { saveProfile, addDemoClassmates } from "./actions";
import { META, MatchCard } from "./match-card";
import { HamkhayalTabs } from "./tabs";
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

export default async function HamkhayalPage() {
  const user = await requireUser();
  // First visit: bring in the sample classmates so there is someone to match with.
  if (await needsDemo(user.email, user.domain)) await seedDemo(user.email);
  const [me, matches] = await Promise.all([
    db.query.profiles.findFirst({ where: eq(profiles.userEmail, user.email) }),
    findMatches(user.email),
  ]);
  const received = matches.filter((m) => m.status === "received");
  const discover = matches.filter((m) => m.status === "none" || m.status === "sent");

  return (
    <>
      <PageHeader
        eyebrow={`Hamkhayal · ${user.domain}`}
        title={
          <>
            Find your <em>hamkhayal</em>.
          </>
        }
        lede="People at your university who share your music, films, books and weekend habits. Build your profile from the apps you already use; nobody sees your links until you both connect."
        action={
          <ActionButton action={addDemoClassmates} pending="Refreshing…" variant="ghost">
            Refresh sample classmates
          </ActionButton>
        }
      />
      <HamkhayalTabs matches={matches} />

      <div className="grid gap-6 xl:grid-cols-[1fr_1.25fr]">
        <div className="flex flex-col gap-6">
          <div>
            <p className="eyebrow mb-1">Your apps</p>
            <h2 className="mb-3 text-[15px] font-semibold tracking-tight">Connect an account, or type in your favourites</h2>
            <TasteSources data={sourceData(me)} />
          </div>

          <Card>
            <CardHeader eyebrow="Your profile" title={me ? me.displayName : "Not set up yet"} />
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

        <div className="flex flex-col gap-6">
          {received.length > 0 && (
            <Link
              href="/hamkhayal/matches"
              className="flex items-center justify-between gap-4 rounded-lg border border-ink bg-ink px-5 py-4 text-paper transition-colors hover:bg-ink-2"
            >
              <span>
                <span className="block text-[15px] font-semibold">
                  {received.length} {received.length === 1 ? "person wants" : "people want"} to connect
                </span>
                <span className="text-[13px] opacity-80">{received.map((m) => m.name.split(" ")[0]).join(", ")} · see what you share</span>
              </span>
              <ArrowRight size={18} aria-hidden />
            </Link>
          )}

          <Card>
            <CardHeader eyebrow="Ranked by shared taste" title="People like you" />
            {!me ? (
              <Empty title="Start with your profile">Connect an app or type in your top 5 books, films and artists above, and you will see who on campus shares them.</Empty>
            ) : discover.length === 0 ? (
              <Empty title="No one yet">Nobody on {user.domain} shares your taste so far. Add more to your profile, or refresh the sample classmates to see how matching works.</Empty>
            ) : (
              <ul className="divide-y divide-rule-2">
                {discover.map((m) => (
                  <MatchCard key={m.email} m={m} />
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
