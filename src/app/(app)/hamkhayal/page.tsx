import { eq } from "drizzle-orm";
import { Music2, Clapperboard, BookOpen, Bike, Sparkles, ExternalLink } from "lucide-react";
import { db, profiles } from "@/db";
import { requireUser } from "@/lib/session";
import { CATEGORIES, findMatches, type Category } from "@/agents/hamkhayal";
import { ActionForm } from "@/components/action-form";
import { ActionButton } from "@/components/action-button";
import { Badge, Card, CardHeader, Empty, Field, PageHeader, cx, inputClass, textareaClass } from "@/components/ui";
import { saveProfile, importLetterboxd, importGoodreads, importScreenshot, connectTo, addDemoClassmates } from "./actions";

const META: Record<Category, { label: string; icon: typeof Music2; hint: string }> = {
  music: { label: "Music", icon: Music2, hint: "Artists, bands, genres" },
  films: { label: "Films & shows", icon: Clapperboard, hint: "Titles you love" },
  books: { label: "Books", icon: BookOpen, hint: "Titles or authors" },
  sports: { label: "Sports & activity", icon: Bike, hint: "Running, cricket, gym…" },
  hobbies: { label: "Hobbies", icon: Sparkles, hint: "Photography, chess, baking…" },
};

const LINKS = ["spotify", "letterboxd", "strava", "goodreads", "instagram"] as const;

export default async function HamkhayalPage() {
  const user = await requireUser();
  const [me, matches] = await Promise.all([
    db.query.profiles.findFirst({ where: eq(profiles.userEmail, user.email) }),
    findMatches(user.email),
  ]);
  const received = matches.filter((m) => m.status === "received");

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
          <ActionButton action={addDemoClassmates} pending="Adding…" variant="ghost">
            Add sample classmates
          </ActionButton>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_1.25fr]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader eyebrow="Import" title="Pull in your taste" />
            <div className="flex flex-col gap-5 px-5 py-5">
              <ActionForm action={importLetterboxd} submit="Import films" pending="Reading Letterboxd…" row>
                <div className="min-w-48 flex-1">
                  <Field label="Letterboxd username">
                    <input name="username" className={inputClass} placeholder="e.g. davidehrlich" autoComplete="off" />
                  </Field>
                </div>
              </ActionForm>
              <ActionForm action={importGoodreads} submit="Import books" pending="Reading Goodreads…" row>
                <div className="min-w-48 flex-1">
                  <Field label="Goodreads profile URL or ID">
                    <input name="userId" className={inputClass} placeholder="goodreads.com/user/show/12345" autoComplete="off" />
                  </Field>
                </div>
              </ActionForm>
              <ActionForm action={importScreenshot} submit="Read screenshot" pending="Reading screenshot…" row>
                <div className="min-w-36">
                  <Field label="Screenshot from">
                    <select name="source" className={inputClass} defaultValue="Spotify Wrapped">
                      <option>Spotify Wrapped</option>
                      <option>Spotify top artists</option>
                      <option>Strava</option>
                      <option>Letterboxd</option>
                      <option>Goodreads</option>
                      <option>Instagram</option>
                    </select>
                  </Field>
                </div>
                <div className="min-w-48 flex-1">
                  <Field label="Image">
                    <input
                      type="file"
                      name="image"
                      accept="image/*"
                      className="h-10 w-full text-[13px] file:mr-3 file:h-10 file:rounded-md file:border file:border-rule file:bg-paper file:px-3"
                    />
                  </Field>
                </div>
              </ActionForm>
            </div>
          </Card>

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
                  <textarea name={c} className={cx(textareaClass, "min-h-16")} defaultValue={me?.taste[c].join(", ") ?? ""} />
                </Field>
              ))}
              <fieldset className="grid gap-3 sm:grid-cols-2">
                <legend className="mb-2 text-[13px] font-medium text-ink-2">Links (shown only to connections)</legend>
                {LINKS.map((k) => (
                  <input
                    key={k}
                    name={`link_${k}`}
                    aria-label={`${k} link`}
                    className={inputClass}
                    defaultValue={me?.links[k] ?? ""}
                    placeholder={`${k[0].toUpperCase()}${k.slice(1)} profile URL`}
                  />
                ))}
              </fieldset>
            </ActionForm>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          {received.length > 0 && (
            <Card>
              <CardHeader eyebrow="Waiting on you" title={`${received.length} connection request${received.length > 1 ? "s" : ""}`} />
              <ul className="divide-y divide-rule-2">
                {received.map((m) => (
                  <li key={m.email} className="flex items-center justify-between gap-4 px-5 py-3">
                    <span className="font-medium">{m.name}</span>
                    <ActionForm action={connectTo} submit="Accept" pending="…" variant="primary">
                      <input type="hidden" name="to" value={m.email} />
                    </ActionForm>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card>
            <CardHeader eyebrow="Ranked by shared taste" title="People like you" />
            {!me ? (
              <Empty title="Start with your profile">Import from Letterboxd or a Spotify screenshot, or type a few favourites, then save.</Empty>
            ) : matches.length === 0 ? (
              <Empty title="No one yet">Nobody on {user.domain} shares your taste so far. Add more to your profile, or add sample classmates to see how matching works.</Empty>
            ) : (
              <ul className="divide-y divide-rule-2">
                {matches.map((m) => (
                  <li key={m.email} className="px-5 py-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="display text-[26px] leading-none">{m.name}</p>
                          {m.isDemo && <Badge>sample</Badge>}
                        </div>
                        <p className="mt-1 text-[13px] text-ink-3">
                          {[m.program, m.semester && `semester ${m.semester}`].filter(Boolean).join(" · ")}
                        </p>
                        {m.bio && <p className="mt-2 text-[14px] text-ink-2">{m.bio}</p>}
                      </div>
                      <div className="text-right">
                        <p className={cx("display text-[40px] leading-none", m.score >= 60 ? "text-safe" : m.score >= 35 ? "text-watch" : "text-ink-3")}>
                          {m.score}
                        </p>
                        <p className="eyebrow">match</p>
                      </div>
                    </div>

                    {Object.keys(m.shared).length > 0 && (
                      <dl className="mt-4 grid gap-2">
                        {(Object.entries(m.shared) as [Category, string[]][]).map(([c, items]) => {
                          const Icon = META[c].icon;
                          return (
                            <div key={c} className="flex items-start gap-3">
                              <dt className="flex w-28 shrink-0 items-center gap-1.5 pt-1 text-[12px] text-ink-3">
                                <Icon size={13} aria-hidden /> {META[c].label.split(" ")[0]}
                              </dt>
                              <dd className="flex flex-wrap gap-1.5">
                                {items.map((it) => (
                                  <span key={it} className="rounded-sm border border-rule bg-paper px-2 py-0.5 text-[13px]">
                                    {it}
                                  </span>
                                ))}
                              </dd>
                            </div>
                          );
                        })}
                      </dl>
                    )}

                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      {m.status === "connected" ? (
                        <>
                          <Badge tone="safe">connected</Badge>
                          {Object.entries(m.links).map(([k, href]) => (
                            <a key={k} href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[13px] text-ink-2 underline-offset-4 hover:underline">
                              {k} <ExternalLink size={12} aria-hidden />
                            </a>
                          ))}
                          {!Object.keys(m.links).length && <span className="text-[13px] text-ink-3">No links shared yet.</span>}
                        </>
                      ) : m.status === "sent" ? (
                        <Badge tone="note">request sent</Badge>
                      ) : (
                        <ActionForm action={connectTo} submit={m.status === "received" ? "Accept" : "Connect"} pending="Sending…" variant="primary" row>
                          <input type="hidden" name="to" value={m.email} />
                          <input name="note" className={cx(inputClass, "w-64")} placeholder="Say why (optional)" aria-label={`Note to ${m.name}`} />
                        </ActionForm>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
