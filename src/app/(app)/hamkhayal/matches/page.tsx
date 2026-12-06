import Link from "next/link";
import { eq } from "drizzle-orm";
import { db, profiles } from "@/db";
import { requireUser } from "@/lib/session";
import { findMatches, needsDemo, seedDemo } from "@/agents/hamkhayal";
import { ButtonLink, Card, CardHeader, Empty, PageHeader } from "@/components/ui";
import { MatchCard } from "../match-card";
import { HamkhayalTabs } from "../tabs";

export default async function MatchesPage() {
  const user = await requireUser();
  if (await needsDemo(user.email, user.domain)) await seedDemo(user.email);
  const [me, matches] = await Promise.all([db.query.profiles.findFirst({ where: eq(profiles.userEmail, user.email) }), findMatches(user.email)]);

  const received = matches.filter((m) => m.status === "received").sort((a, b) => (b.since ?? 0) - (a.since ?? 0));
  const connected = matches.filter((m) => m.status === "connected");
  const sent = matches.filter((m) => m.status === "sent");
  const avg = connected.length ? Math.round(connected.reduce((t, m) => t + m.score, 0) / connected.length) : null;

  return (
    <>
      <PageHeader
        eyebrow={`Hamkhayal · ${user.domain}`}
        title={
          <>
            Your <em>matches</em>.
          </>
        }
        lede={
          received.length
            ? `${received.length} ${received.length === 1 ? "person wants" : "people want"} to connect. ${connected.length ? `You're connected with ${connected.length}.` : ""}`
            : connected.length
              ? `You're connected with ${connected.length} ${connected.length === 1 ? "person" : "people"}${avg != null ? `, ${avg} average match` : ""}. Their links are below.`
              : "People you've connected with, and the ones who want to connect with you."
        }
      />
      <HamkhayalTabs matches={matches} />

      {!me && (
        <Card className="mb-6">
          <Empty
            title="Your profile is empty"
            action={
              <ButtonLink href="/hamkhayal/profile" variant="primary">
                Build your profile
              </ButtonLink>
            }
          >
            Match scores below are 0 until you add what you like. Connect Spotify, Letterboxd, Goodreads or Strava, or type in your favourites.
          </Empty>
        </Card>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader eyebrow="Waiting on you" title={received.length ? `${received.length} request${received.length === 1 ? "" : "s"}` : "No requests"} />
            {received.length === 0 ? (
              <Empty title="Nothing new">When someone on campus wants to connect, their note and what you share shows up here.</Empty>
            ) : (
              <ul className="divide-y divide-rule-2">
                {received.map((m) => (
                  <MatchCard key={m.email} m={m} showNote />
                ))}
              </ul>
            )}
          </Card>

          {sent.length > 0 && (
            <Card>
              <CardHeader eyebrow="Waiting on them" title={`${sent.length} sent request${sent.length === 1 ? "" : "s"}`} />
              <ul className="divide-y divide-rule-2">
                {sent.map((m) => (
                  <MatchCard key={m.email} m={m} showNote />
                ))}
              </ul>
            </Card>
          )}
        </div>

        <Card className="self-start">
          <CardHeader eyebrow="Connected" title={connected.length ? `${connected.length} hamkhayal${connected.length === 1 ? "" : "s"}` : "No connections yet"} />
          {connected.length === 0 ? (
            <Empty
              title="Make the first move"
              action={
                <ButtonLink href="/hamkhayal" variant="secondary">
                  Discover people
                </ButtonLink>
              }
            >
              Accept a request or press Connect on someone in Discover. Once you&apos;re both in, you see each other&apos;s Spotify, Letterboxd and other links.
            </Empty>
          ) : (
            <ul className="divide-y divide-rule-2">
              {connected.map((m) => (
                <MatchCard key={m.email} m={m} />
              ))}
            </ul>
          )}
          {connected.length > 0 && (
            <p className="border-t border-rule-2 px-5 py-3 text-[12px] text-ink-3">
              Only people you&apos;re connected with see your links. Edit them on{" "}
              <Link href="/hamkhayal/profile" className="underline underline-offset-4">
                My profile
              </Link>
              .
            </p>
          )}
        </Card>
      </div>
    </>
  );
}
