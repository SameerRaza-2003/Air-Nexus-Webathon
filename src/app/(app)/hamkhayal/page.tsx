import { eq } from "drizzle-orm";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { db, profiles } from "@/db";
import { requireUser } from "@/lib/session";
import { findMatches, needsDemo, seedDemo } from "@/agents/hamkhayal";
import { ActionButton } from "@/components/action-button";
import { ButtonLink, Card, CardHeader, Empty, PageHeader } from "@/components/ui";
import { addDemoClassmates } from "./actions";
import { MatchCard } from "./match-card";
import { HamkhayalTabs } from "./tabs";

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

      <div className="mx-auto flex max-w-3xl flex-col gap-6">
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
              <Empty
                title="Start with your profile"
                action={
                  <ButtonLink href="/hamkhayal/profile" variant="primary">
                    Set up my profile
                  </ButtonLink>
                }
              >
                Connect an app or type in your top 5 books, films and artists, and you will see who on campus shares them.
              </Empty>
            ) : discover.length === 0 ? (
              <Empty title="No one yet">Nobody on {user.domain} shares your taste so far. Add more to <a href="/hamkhayal/profile" className="underline underline-offset-4">your profile</a>, or refresh the sample classmates to see how matching works.</Empty>
            ) : (
              <ul className="divide-y divide-rule-2">
                {discover.map((m) => (
                  <MatchCard key={m.email} m={m} />
                ))}
              </ul>
            )}
          </Card>
      </div>
    </>
  );
}
