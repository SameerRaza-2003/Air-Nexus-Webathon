import { Music2, Clapperboard, BookOpen, Bike, Sparkles, ExternalLink, Quote } from "lucide-react";
import type { Category, Match } from "@/agents/hamkhayal";
import { ActionForm } from "@/components/action-form";
import { Badge, cx, inputClass } from "@/components/ui";
import { relative } from "@/lib/time";
import { connectTo } from "./actions";

export const META: Record<Category, { label: string; icon: typeof Music2; hint: string }> = {
  music: { label: "Music", icon: Music2, hint: "Artists, bands, genres" },
  films: { label: "Films & shows", icon: Clapperboard, hint: "Titles you love" },
  books: { label: "Books", icon: BookOpen, hint: "Titles or authors" },
  sports: { label: "Sports & activity", icon: Bike, hint: "Running, cricket, gym…" },
  hobbies: { label: "Hobbies", icon: Sparkles, hint: "Photography, chess, baking…" },
};

/** One person: who they are, match score, what you share, and the connect / accept / links row. */
export function MatchCard({ m, showNote = false }: { m: Match; showNote?: boolean }) {
  return (
    <li className="px-5 py-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="display text-[26px] leading-none">{m.name}</p>
            {m.isDemo && <Badge>sample</Badge>}
          </div>
          <p className="mt-1 text-[13px] text-ink-3">{[m.program, m.semester && `semester ${m.semester}`].filter(Boolean).join(" · ")}</p>
          {m.bio && <p className="mt-2 text-[14px] text-ink-2">{m.bio}</p>}
        </div>
        <div className="text-right">
          <p className={cx("display text-[40px] leading-none", m.score >= 60 ? "text-safe" : m.score >= 35 ? "text-watch" : "text-ink-3")}>{m.score}</p>
          <p className="eyebrow">match</p>
        </div>
      </div>

      {showNote && m.note && (
        <blockquote className="mt-3 flex gap-2 rounded-md bg-paper px-3 py-2.5 text-[14px] text-ink-2">
          <Quote size={14} className="mt-0.5 shrink-0 text-ink-3" aria-hidden />
          <span>
            {m.note}
            {m.since && <span className="ml-2 text-[12px] text-ink-3">· {relative(m.since)}</span>}
          </span>
        </blockquote>
      )}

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
        ) : m.status === "received" ? (
          <ActionForm action={connectTo} submit="Accept" pending="Accepting…" variant="primary" row>
            <input type="hidden" name="to" value={m.email} />
          </ActionForm>
        ) : (
          <ActionForm action={connectTo} submit="Connect" pending="Sending…" variant="primary" row>
            <input type="hidden" name="to" value={m.email} />
            <input name="note" className={cx(inputClass, "w-64")} placeholder="Say why (optional)" aria-label={`Note to ${m.name}`} />
          </ActionForm>
        )}
      </div>
    </li>
  );
}
