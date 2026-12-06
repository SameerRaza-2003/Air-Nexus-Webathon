"use client";

import { useState, type ReactNode } from "react";
import { Bike, BookOpen, Check, Clapperboard, ExternalLink, Keyboard, Link2, Music2, Plus, Trash2 } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { ActionButton } from "@/components/action-button";
import { Badge, Card, Field, cx, inputClass } from "@/components/ui";
import { ACTIVITIES, FREQUENCIES, MAX_ACTIVITIES, TOP_N, formatActivity } from "@/lib/taste-sources";
import {
  connectGoodreads,
  connectLetterboxd,
  connectSpotify,
  connectStrava,
  disconnectApp,
  saveActivities,
  saveTopFive,
} from "./actions";

export type SourceData = {
  links: { spotify?: string; letterboxd?: string; goodreads?: string; strava?: string };
  top: { spotify: string[]; letterboxd: string[]; goodreads: string[] };
  activities: { raw: string; activity: string; frequency: string }[];
};

const fileClass =
  "h-10 w-full text-[13px] text-ink-2 file:mr-3 file:h-10 file:cursor-pointer file:rounded-md file:border file:border-rule file:bg-paper file:px-3 file:text-ink";

export function TasteSources({ data }: { data: SourceData }) {
  return (
    <div className="flex flex-col gap-4">
      <SourceCard
        app="spotify"
        name="Spotify"
        icon={Music2}
        link={data.links.spotify}
        connect={
          <ActionForm action={connectSpotify} submit="Connect Spotify" pending="Reading…" className="w-full">
            <Field label="Profile link" hint="Spotify → your profile → ··· → Share → Copy link to profile.">
              <input name="url" className={inputClass} placeholder="open.spotify.com/user/…" autoComplete="off" defaultValue={data.links.spotify ?? ""} />
            </Field>
            <Field label="Spotify Wrapped" hint="Upload a screenshot of your Wrapped (top artists, top songs or genres). Optional.">
              <input type="file" name="image" accept="image/*" className={fileClass} />
            </Field>
          </ActionForm>
        }
        manual={<TopList app="spotify" label="Your top 5 artists" placeholder={["Hasan Raheem", "Arctic Monkeys", "Ali Sethi", "Mitski", "Coke Studio"]} items={data.top.spotify} />}
      />

      <SourceCard
        app="letterboxd"
        name="Letterboxd"
        icon={Clapperboard}
        link={data.links.letterboxd}
        connect={
          <ActionForm action={connectLetterboxd} submit="Connect Letterboxd" pending="Reading Letterboxd…" className="w-full">
            <Field label="Username or profile link" hint="Imports films you rated 3.5★ or higher from your public diary.">
              <input name="username" className={inputClass} placeholder="e.g. davidehrlich" autoComplete="off" />
            </Field>
          </ActionForm>
        }
        manual={<TopList app="letterboxd" label="Your top 5 films or shows" placeholder={["Past Lives", "Interstellar", "Joyland", "Aftersun", "Dune: Part Two"]} items={data.top.letterboxd} />}
      />

      <SourceCard
        app="goodreads"
        name="Goodreads"
        icon={BookOpen}
        link={data.links.goodreads}
        connect={
          <ActionForm action={connectGoodreads} submit="Connect Goodreads" pending="Reading Goodreads…" className="w-full">
            <Field label="Profile link or user ID" hint="Imports everything on your public “read” shelf.">
              <input name="userId" className={inputClass} placeholder="goodreads.com/user/show/12345" autoComplete="off" />
            </Field>
          </ActionForm>
        }
        manual={<TopList app="goodreads" label="Your top 5 books" placeholder={["Norwegian Wood", "Atomic Habits", "The Alchemist", "Pachinko", "Dune"]} items={data.top.goodreads} />}
      />

      <SourceCard
        app="strava"
        name="Strava"
        icon={Bike}
        link={data.links.strava}
        connect={
          <ActionForm action={connectStrava} submit="Connect Strava" pending="Reading…" className="w-full">
            <Field label="Profile link" hint="Strava → You → Share profile.">
              <input name="url" className={inputClass} placeholder="strava.com/athletes/…" autoComplete="off" defaultValue={data.links.strava ?? ""} />
            </Field>
            <Field label="Screenshot" hint="Your profile, a year in sport or a weekly summary. Optional.">
              <input type="file" name="image" accept="image/*" className={fileClass} />
            </Field>
          </ActionForm>
        }
        manual={<Activities initial={data.activities} />}
      />
    </div>
  );
}

function SourceCard({
  app,
  name,
  icon: Icon,
  link,
  connect,
  manual,
}: {
  app: string;
  name: string;
  icon: typeof Music2;
  link?: string;
  connect: ReactNode;
  manual: ReactNode;
}) {
  const [tab, setTab] = useState<"connect" | "manual">("connect");
  const tabId = (t: string) => `${app}-${t}`;
  return (
    <Card>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-rule-2 px-5 pb-3 pt-4">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-md bg-rule-2 text-ink-2" aria-hidden>
            <Icon size={16} />
          </span>
          <h3 className="text-[15px] font-semibold tracking-tight">{name}</h3>
          {link && (
            <Badge tone="safe">
              <Check size={11} className="mr-1" aria-hidden /> linked
            </Badge>
          )}
        </div>
        <div role="tablist" aria-label={`${name}: how to add`} className="flex rounded-md border border-rule bg-paper p-0.5">
          {(
            [
              ["connect", "Connect account", Link2],
              ["manual", "Type it in", Keyboard],
            ] as const
          ).map(([t, label, TabIcon]) => (
            <button
              key={t}
              type="button"
              role="tab"
              id={tabId(t)}
              aria-selected={tab === t}
              aria-controls={tabId(`${t}-panel`)}
              onClick={() => setTab(t)}
              className={cx(
                "inline-flex h-8 items-center gap-1.5 rounded px-2.5 text-[13px] transition-colors",
                tab === t ? "bg-ink text-paper" : "text-ink-2 hover:text-ink",
              )}
            >
              <TabIcon size={13} aria-hidden /> {label}
            </button>
          ))}
        </div>
      </header>
      <div role="tabpanel" id={tabId(`${tab}-panel`)} aria-labelledby={tabId(tab)} className="px-5 py-4">
        {tab === "connect" ? (
          <div className="flex flex-col gap-3">
            {link && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-paper px-3 py-2 text-[13px]">
                <a href={link} target="_blank" rel="noreferrer" className="inline-flex min-w-0 items-center gap-1 truncate text-ink-2 underline-offset-4 hover:underline">
                  <span className="truncate">{link.replace(/^https?:\/\/(www\.)?/, "")}</span> <ExternalLink size={12} aria-hidden />
                </a>
                <ActionButton action={disconnectApp} fields={{ app }} pending="…" variant="ghost">
                  Disconnect
                </ActionButton>
              </div>
            )}
            {connect}
          </div>
        ) : (
          manual
        )}
      </div>
    </Card>
  );
}

function TopList({ app, label, placeholder, items }: { app: string; label: string; placeholder: string[]; items: string[] }) {
  return (
    <ActionForm action={saveTopFive} submit="Save list" pending="Saving…" className="w-full">
      <input type="hidden" name="app" value={app} />
      <input type="hidden" name="previous" value={JSON.stringify(items)} />
      <fieldset key={items.join("|")} className="flex flex-col gap-2">
        <legend className="mb-2 text-[13px] font-medium text-ink-2">{label}</legend>
        {Array.from({ length: TOP_N }, (_, i) => (
          <div key={i} className="flex items-center gap-3">
            <span className="num w-4 text-right text-[13px] text-ink-3" aria-hidden>
              {i + 1}
            </span>
            <input
              name={`item_${i}`}
              aria-label={`${label}, number ${i + 1}`}
              className={inputClass}
              defaultValue={items[i] ?? ""}
              placeholder={placeholder[i]}
              autoComplete="off"
            />
          </div>
        ))}
      </fieldset>
    </ActionForm>
  );
}

function Activities({ initial }: { initial: SourceData["activities"] }) {
  return (
    <ActionForm action={saveActivities} submit="Save activities" pending="Saving…" className="w-full">
      <input type="hidden" name="previous" value={JSON.stringify(initial.map((a) => a.raw))} />
      <ActivityRows key={initial.map((a) => a.raw).join("|")} initial={initial} />
    </ActionForm>
  );
}

function ActivityRows({ initial }: { initial: SourceData["activities"] }) {
  const [rows, setRows] = useState(() =>
    (initial.length ? initial : [{ raw: "", activity: "", frequency: "" }]).map((r, i) => ({ ...r, id: i })),
  );
  const [nextId, setNextId] = useState(rows.length);
  const update = (id: number, patch: Partial<{ activity: string; frequency: string }>) =>
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  return (
    <>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-[13px] font-medium text-ink-2">What you do, and how often</legend>
        {rows.map((r, i) => (
          <div key={r.id} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
            <select
              name={`activity_${i}`}
              aria-label={`Activity ${i + 1}`}
              className={inputClass}
              value={r.activity}
              onChange={(e) => update(r.id, { activity: e.target.value })}
            >
              <option value="">Choose activity…</option>
              {ACTIVITIES.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
            <select
              name={`frequency_${i}`}
              aria-label={`How often for activity ${i + 1}`}
              className={inputClass}
              value={r.frequency}
              onChange={(e) => update(r.id, { frequency: e.target.value })}
            >
              <option value="">How often…</option>
              {FREQUENCIES.map((f) => (
                <option key={f} value={f}>
                  {f[0].toUpperCase() + f.slice(1)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.id !== r.id) : [{ ...rs[0], activity: "", frequency: "" }]))}
              aria-label={`Remove activity ${i + 1}`}
              className="grid size-10 place-items-center rounded-md text-ink-3 hover:bg-rule-2 hover:text-ink"
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </fieldset>
      {rows.length < MAX_ACTIVITIES && (
        <button
          type="button"
          onClick={() => {
            setRows((rs) => [...rs, { raw: "", activity: "", frequency: "", id: nextId }]);
            setNextId((n) => n + 1);
          }}
          className="inline-flex items-center gap-1.5 self-start text-[13px] text-ink-2 underline-offset-4 hover:underline"
        >
          <Plus size={14} aria-hidden /> Add another
        </button>
      )}
      {rows.some((r) => r.activity) && (
        <p className="text-[12px] text-ink-3">
          On your profile:{" "}
          {rows
            .filter((r) => r.activity)
            .map((r) => formatActivity(r.activity, r.frequency))
            .join(", ")}
        </p>
      )}
    </>
  );
}
