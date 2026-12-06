import { and, eq, ne } from "drizzle-orm";
import { CalendarDays, Check, Plus, Sparkles } from "lucide-react";
import { db, profiles, communityInterests } from "@/db";
import { requireUser } from "@/lib/session";
import { findMatches, needsDemo, seedDemo, emptyTaste } from "@/agents/hamkhayal";
import { COMMUNITIES, fit, suggestCommunities, type Community, type CommunityFit } from "@/agents/communities";
import { ActionButton } from "@/components/action-button";
import { Badge, ButtonLink, Card, CardHeader, Empty, PageHeader, cx } from "@/components/ui";
import { toggleCommunity } from "../actions";
import { HamkhayalTabs } from "../tabs";

const fitLabel = (score: number) => (score >= 60 ? { text: "Strong fit", tone: "safe" as const } : score >= 30 ? { text: "Good fit", tone: "note" as const } : { text: "Might fit", tone: "plain" as const });

export default async function CommunitiesPage() {
  const user = await requireUser();
  if (await needsDemo(user.email, user.domain)) await seedDemo(user.email);
  const [me, matches, others, interests] = await Promise.all([
    db.query.profiles.findFirst({ where: eq(profiles.userEmail, user.email) }),
    findMatches(user.email),
    db.query.profiles.findMany({ where: and(eq(profiles.domain, user.domain), ne(profiles.userEmail, user.email)) }),
    db.query.communityInterests.findMany({ where: eq(communityInterests.userEmail, user.email) }),
  ]);

  const joined = new Set(interests.map((i) => i.communityId));
  const suggestions = suggestCommunities(me?.taste ?? emptyTaste(), me?.program ?? null);
  const suggestedIds = new Set(suggestions.map((s) => s.community.id));
  const rest = COMMUNITIES.filter((c) => !suggestedIds.has(c.id));

  // People you already match with (or are connected to) who would also fit each community.
  const close = new Map(matches.filter((m) => m.status === "connected" || m.score >= 30).map((m) => [m.email, m]));
  const peopleFor = (c: Community) =>
    others
      .filter((o) => close.has(o.userEmail) && fit(c, o.taste, o.program).score >= 30)
      .sort((a, b) => (close.get(b.userEmail)!.status === "connected" ? 1 : 0) - (close.get(a.userEmail)!.status === "connected" ? 1 : 0) || close.get(b.userEmail)!.score - close.get(a.userEmail)!.score)
      .map((o) => o.displayName.split(" ")[0]);

  const mine = suggestions.filter((s) => joined.has(s.community.id)).concat(rest.filter((c) => joined.has(c.id)).map((c) => ({ community: c, score: 0, reasons: [] })));
  const forYou = suggestions.filter((s) => !joined.has(s.community.id));

  return (
    <>
      <PageHeader
        eyebrow={`Hamkhayal · ${user.domain}`}
        title={
          <>
            Find your <em>people</em>.
          </>
        }
        lede="Societies and clubs picked from your music, films, books, activities and program, with the classmates you match who would fit there too."
      />
      <HamkhayalTabs matches={matches} />

      {!me && (
        <Card className="mb-6">
          <Empty
            title="Tell us what you like first"
            action={
              <ButtonLink href="/hamkhayal/profile" variant="primary">
                Build your profile
              </ButtonLink>
            }
          >
            Suggestions come from your profile. Connect an app or type in your favourites, then come back.
          </Empty>
        </Card>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader eyebrow="Suggested for you" title={forYou.length ? `${forYou.length} communities` : "No suggestions yet"} action={<Badge>sample list</Badge>} />
          {forYou.length === 0 ? (
            <Empty title={me ? "Nothing new" : "Waiting on your profile"}>
              {me ? "You've already marked every community that fits. Add more to your profile to see others." : "Add a few favourites to your profile to get suggestions."}
            </Empty>
          ) : (
            <ul className="divide-y divide-rule-2">
              {forYou.map((s) => (
                <CommunityRow key={s.community.id} f={s} people={peopleFor(s.community)} joined={false} />
              ))}
            </ul>
          )}
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader eyebrow="Interested" title={mine.length ? `Your communities (${mine.length})` : "Your communities"} />
            {mine.length === 0 ? (
              <Empty title="None yet">Press “I&apos;m interested” on a suggestion to keep it here with its meeting time.</Empty>
            ) : (
              <ul className="divide-y divide-rule-2">
                {mine.map((s) => (
                  <CommunityRow key={s.community.id} f={s} people={peopleFor(s.community)} joined compact />
                ))}
              </ul>
            )}
          </Card>

          {rest.filter((c) => !joined.has(c.id)).length > 0 && (
            <Card>
              <CardHeader eyebrow="Everything else" title="Other communities" />
              <ul className="divide-y divide-rule-2">
                {rest
                  .filter((c) => !joined.has(c.id))
                  .map((c) => (
                    <CommunityRow key={c.id} f={{ community: c, score: 0, reasons: [] }} people={[]} joined={false} compact />
                  ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

function CommunityRow({ f, people, joined, compact = false }: { f: CommunityFit; people: string[]; joined: boolean; compact?: boolean }) {
  const c = f.community;
  const label = f.score > 0 ? fitLabel(f.score) : null;
  return (
    <li className={cx("flex flex-col gap-2.5 px-5", compact ? "py-3.5" : "py-5")}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className={cx("font-semibold", compact ? "text-[15px]" : "display text-[24px] font-normal leading-tight")}>{c.name}</p>
            {label && !compact && <Badge tone={label.tone}>{label.text}</Badge>}
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-[12px] text-ink-3">
            <CalendarDays size={12} aria-hidden /> {c.kind} · meets {c.meets}
          </p>
        </div>
        <ActionButton action={toggleCommunity} fields={{ id: c.id }} pending="…" variant={joined ? "secondary" : compact ? "ghost" : "primary"}>
          {joined ? (
            <>
              <Check size={14} aria-hidden /> Interested
            </>
          ) : (
            <>
              <Plus size={14} aria-hidden /> I&apos;m interested
            </>
          )}
        </ActionButton>
      </div>
      {!compact && <p className="text-[14px] text-ink-2">{c.blurb}</p>}
      {f.reasons.length > 0 && (
        <p className="flex items-start gap-1.5 text-[13px] text-ink-2">
          <Sparkles size={13} className="mt-0.5 shrink-0 text-ink-3" aria-hidden />
          <span>{f.reasons.join(" · ")}</span>
        </p>
      )}
      {people.length > 0 && (
        <p className="text-[13px] text-ink-3">
          Would suit <span className="text-ink-2">{people.slice(0, 3).join(", ")}</span>
          {people.length > 3 && ` and ${people.length - 3} more`} from your matches.
        </p>
      )}
    </li>
  );
}
