import Link from "next/link";
import { eq } from "drizzle-orm";
import { ArrowUpRight, Check, Eye, Lock } from "lucide-react";
import { db, profiles, communityInterests, type Links } from "@/db";
import { requireUser } from "@/lib/session";
import { CATEGORIES, findMatches, needsDemo, seedDemo } from "@/agents/hamkhayal";
import { COMMUNITIES } from "@/agents/communities";
import { Badge, Card, CardHeader, PageHeader, cx } from "@/components/ui";
import { fmt } from "@/lib/time";
import { META } from "../match-card";
import { HamkhayalTabs } from "../tabs";
import { ProfileEditor } from "../profile-editor";

const LINK_LABELS: Record<keyof Links, string> = {
  spotify: "Spotify",
  letterboxd: "Letterboxd",
  goodreads: "Goodreads",
  strava: "Strava",
  instagram: "Instagram",
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");

export default async function MyProfilePage() {
  const user = await requireUser();
  if (await needsDemo(user.email, user.domain)) await seedDemo(user.email);
  const [me, matches, interests] = await Promise.all([
    db.query.profiles.findFirst({ where: eq(profiles.userEmail, user.email) }),
    findMatches(user.email),
    db.query.communityInterests.findMany({ where: eq(communityInterests.userEmail, user.email) }),
  ]);

  const name = me?.displayName ?? user.name;
  const connected = matches.filter((m) => m.status === "connected");
  const requests = matches.filter((m) => m.status === "received");
  const closest = matches.filter((m) => m.status !== "connected")[0];
  const communities = COMMUNITIES.filter((c) => interests.some((i) => i.communityId === c.id));
  const links = (Object.entries(me?.links ?? {}) as [keyof Links, string][]).filter(([, v]) => v);

  // What is filled in, and what would improve matches most.
  const checks = [
    ...CATEGORIES.map((c) => ({ done: (me?.taste[c].length ?? 0) > 0, label: `Add ${META[c].label.toLowerCase()}`, href: "#apps" })),
    { done: Boolean(me?.bio), label: "Write a line about you", href: "#details" },
    { done: Boolean(me?.program && me?.semester), label: "Add your program and semester", href: "#details" },
    { done: links.length > 0, label: "Link at least one app", href: "#apps" },
  ];
  const complete = Math.round((checks.filter((c) => c.done).length / checks.length) * 100);
  const todo = checks.filter((c) => !c.done);

  return (
    <>
      <PageHeader
        eyebrow={`Hamkhayal · ${user.domain}`}
        title={
          <>
            My <em>profile</em>.
          </>
        }
        lede="This is what classmates see when Saathi suggests you to them. Your app links stay hidden until you both connect."
      />
      <HamkhayalTabs matches={matches} />

      <div className="grid gap-6 xl:grid-cols-[1fr_1.1fr]">
        <div className="flex flex-col gap-6 xl:sticky xl:top-6 xl:self-start">
          <Card>
            <div className="flex items-center justify-between gap-3 border-b border-rule-2 px-5 py-2.5 text-[12px] text-ink-3">
              <span className="inline-flex items-center gap-1.5">
                <Eye size={13} aria-hidden /> How classmates see you
              </span>
              {me && <span>Updated {fmt(me.updatedAt, "d MMM")}</span>}
            </div>

            <div className="flex items-start gap-4 px-5 pt-5">
              {user.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.image} alt="" className="size-16 shrink-0 rounded-full border border-rule object-cover" referrerPolicy="no-referrer" />
              ) : (
                <span className="display grid size-16 shrink-0 place-items-center rounded-full bg-ink text-[26px] text-paper" aria-hidden>
                  {initials(name)}
                </span>
              )}
              <div className="min-w-0">
                <p className="display text-[32px] leading-none">{name}</p>
                <p className="mt-1.5 text-[13px] text-ink-3">
                  {[me?.program, me?.semester && `semester ${me.semester}`, user.domain].filter(Boolean).join(" · ")}
                </p>
                {me?.bio ? <p className="mt-2 text-[14px] text-ink-2">{me.bio}</p> : <p className="mt-2 text-[14px] italic text-ink-3">No bio yet.</p>}
              </div>
            </div>

            <dl className="mt-5 grid grid-cols-3 divide-x divide-rule-2 border-y border-rule-2 text-center">
              {[
                { n: connected.length, label: "connections", href: "/hamkhayal/matches" },
                { n: requests.length, label: "requests", href: "/hamkhayal/matches" },
                { n: communities.length, label: "communities", href: "/hamkhayal/communities" },
              ].map((s) => (
                <Link key={s.label} href={s.href} className="flex flex-col gap-0.5 py-3 hover:bg-paper">
                  <dd className="display text-[28px] leading-none">{s.n}</dd>
                  <dt className="eyebrow">{s.label}</dt>
                </Link>
              ))}
            </dl>

            <div className="flex flex-col gap-3 px-5 py-5">
              {CATEGORIES.map((c) => {
                const Icon = META[c].icon;
                const items = me?.taste[c] ?? [];
                return (
                  <div key={c} className="grid grid-cols-[112px_1fr] items-start gap-3">
                    <span className="flex items-center gap-1.5 pt-1 text-[12px] text-ink-3">
                      <Icon size={13} aria-hidden /> {META[c].label}
                    </span>
                    {items.length ? (
                      <ul className="flex flex-wrap gap-1.5">
                        {items.slice(0, 10).map((it) => (
                          <li key={it} className="rounded-sm border border-rule bg-paper px-2 py-0.5 text-[13px]">
                            {it}
                          </li>
                        ))}
                        {items.length > 10 && <li className="px-1 py-0.5 text-[13px] text-ink-3">+{items.length - 10} more</li>}
                      </ul>
                    ) : (
                      <a href="#apps" className="pt-0.5 text-[13px] text-ink-3 underline-offset-4 hover:text-ink hover:underline">
                        Nothing yet. Add some
                      </a>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="border-t border-rule-2 px-5 py-4">
              <p className="mb-2 flex items-center gap-1.5 text-[12px] text-ink-3">
                <Lock size={12} aria-hidden /> Linked apps, visible only to connections
              </p>
              {links.length ? (
                <ul className="flex flex-wrap gap-2">
                  {links.map(([k, href]) => (
                    <li key={k}>
                      <a
                        href={href}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-rule bg-paper px-2.5 py-1 text-[13px] text-ink-2 hover:border-ink-3 hover:text-ink"
                      >
                        {LINK_LABELS[k]} <ArrowUpRight size={12} aria-hidden />
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px] text-ink-3">No apps linked yet.</p>
              )}
            </div>

            {communities.length > 0 && (
              <div className="border-t border-rule-2 px-5 py-4">
                <p className="mb-2 text-[12px] text-ink-3">Communities</p>
                <ul className="flex flex-wrap gap-2">
                  {communities.map((c) => (
                    <li key={c.id}>
                      <Badge tone="note">{c.name}</Badge>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          <Card>
            <CardHeader eyebrow="Profile strength" title={`${complete}% complete`} />
            <div className="px-5 py-4">
              <div className="h-2 overflow-hidden rounded-full bg-rule-2" role="img" aria-label={`${complete}% complete`}>
                <div className={cx("h-full rounded-full", complete >= 80 ? "bg-safe" : complete >= 50 ? "bg-watch" : "bg-urgent")} style={{ width: `${complete}%` }} />
              </div>
              {todo.length ? (
                <ul className="mt-3 flex flex-col gap-1.5 text-[14px]">
                  {todo.map((t) => (
                    <li key={t.label}>
                      <a href={t.href} className="text-ink-2 underline-offset-4 hover:text-ink hover:underline">
                        {t.label}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 flex items-center gap-1.5 text-[14px] text-safe">
                  <Check size={14} aria-hidden /> Everything is filled in. More detail still means better matches.
                </p>
              )}
              {closest && closest.score > 0 && (
                <p className="mt-4 border-t border-rule-2 pt-3 text-[13px] text-ink-3">
                  Closest match right now:{" "}
                  <Link href="/hamkhayal" className="font-medium text-ink-2 underline-offset-4 hover:underline">
                    {closest.name}
                  </Link>{" "}
                  at {closest.score}.
                </p>
              )}
            </div>
          </Card>
        </div>

        <ProfileEditor me={me} user={user} />
      </div>
    </>
  );
}
