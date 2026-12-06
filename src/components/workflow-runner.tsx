"use client";

import { useEffect, useRef, useState } from "react";
import { BellRing, BriefcaseBusiness, CalendarClock, Check, CircleDashed, GraduationCap, Loader2, Workflow, X } from "lucide-react";
import { Badge, Button, cx } from "./ui";
import type { StepResult, WorkflowAgent } from "@/agents/orchestrator";

type Step = { agent: WorkflowAgent; reads: string; does: string };
type Status = "queued" | "running" | "done" | "failed";

const ICONS: Record<WorkflowAgent, typeof Check> = {
  Deadlines: CalendarClock,
  Planner: GraduationCap,
  Internships: BriefcaseBusiness,
  Alerts: BellRing,
};

const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

/** "Run all agents" button that opens a live view of the orchestrator running each agent in turn. */
export function WorkflowRunner({
  steps,
  run,
}: {
  steps: Step[];
  run: (agent: string) => Promise<StepResult>;
}) {
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<Record<string, Status>>({});
  const [results, setResults] = useState<Record<string, StepResult>>({});
  const [startedAt, setStartedAt] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setElapsed(Date.now() - startedAt), 100);
    return () => clearInterval(t);
  }, [running, startedAt]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !running && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, running]);

  async function start() {
    const t0 = Date.now();
    setOpen(true);
    setRunning(true);
    setResults({});
    setStartedAt(t0);
    setElapsed(0);
    setStatus(Object.fromEntries(steps.map((s) => [s.agent, "queued"])));
    for (const s of steps) {
      setStatus((p) => ({ ...p, [s.agent]: "running" }));
      try {
        const r = await run(s.agent);
        setResults((p) => ({ ...p, [s.agent]: r }));
        setStatus((p) => ({ ...p, [s.agent]: r.ok ? "done" : "failed" }));
      } catch (err) {
        setResults((p) => ({
          ...p,
          [s.agent]: { agent: s.agent, ok: false, ms: 0, logs: [{ agent: s.agent, summary: err instanceof Error ? err.message : String(err), tone: "urgent" }] },
        }));
        setStatus((p) => ({ ...p, [s.agent]: "failed" }));
      }
    }
    setElapsed(Date.now() - t0);
    setRunning(false);
    closeRef.current?.focus();
  }

  const done = steps.filter((s) => status[s.agent] === "done" || status[s.agent] === "failed").length;
  const failed = steps.filter((s) => status[s.agent] === "failed").length;

  return (
    <>
      <Button onClick={start} disabled={running} aria-busy={running}>
        {running ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <Workflow size={15} aria-hidden />}
        {running ? "Agents working…" : "Run all agents"}
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 px-4 py-10" onClick={() => !running && setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="workflow-title"
            className="w-full max-w-2xl rounded-lg border border-rule bg-sheet shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="flex items-start justify-between gap-4 border-b border-rule-2 px-6 pb-4 pt-5">
              <div>
                <p className="eyebrow mb-1">Orchestrator</p>
                <h2 id="workflow-title" className="display text-[30px] leading-none">
                  {running ? "Agents at work" : failed ? `${steps.length - failed} of ${steps.length} agents finished` : "All agents finished"}
                </h2>
                <p className="mt-2 text-[13px] text-ink-3" aria-live="polite">
                  Step {Math.min(done + (running ? 1 : 0), steps.length)} of {steps.length} · <span className="num">{secs(elapsed)}</span>
                </p>
              </div>
              <button
                ref={closeRef}
                onClick={() => setOpen(false)}
                disabled={running}
                aria-label="Close"
                className="grid size-9 place-items-center rounded-md text-ink-3 hover:bg-rule-2 hover:text-ink disabled:opacity-30"
              >
                <X size={18} />
              </button>
            </header>

            <div className="h-1 bg-rule-2" aria-hidden>
              <div className={cx("h-full transition-all duration-300", failed ? "bg-watch" : "bg-safe")} style={{ width: `${(done / steps.length) * 100}%` }} />
            </div>

            <ol className="px-6 py-5">
              {steps.map((s, i) => {
                const st = status[s.agent] ?? "queued";
                const r = results[s.agent];
                const Icon = ICONS[s.agent];
                const last = i === steps.length - 1;
                return (
                  <li key={s.agent} className="relative grid grid-cols-[40px_1fr] gap-4 pb-6 last:pb-0">
                    {!last && (
                      <span
                        className={cx("absolute left-[19px] top-11 bottom-1 w-0.5", st === "done" ? "bg-safe" : st === "failed" ? "bg-urgent" : "bg-rule")}
                        aria-hidden
                      />
                    )}
                    <span
                      className={cx(
                        "relative grid size-10 place-items-center rounded-full border-2 transition-colors",
                        st === "running" && "border-ink bg-paper text-ink",
                        st === "done" && "border-safe bg-safe-soft text-safe",
                        st === "failed" && "border-urgent bg-urgent-soft text-urgent",
                        st === "queued" && "border-rule bg-paper text-ink-3",
                      )}
                      aria-hidden
                    >
                      {st === "running" ? <Loader2 size={18} className="animate-spin" /> : <Icon size={18} />}
                    </span>
                    <div className={cx("min-w-0 pt-1 transition-opacity", st === "queued" && "opacity-55")}>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[15px] font-semibold">{s.agent}</p>
                        <StatusBadge status={st} />
                        {r && <span className="num text-[11px] text-ink-3">{secs(r.ms)}</span>}
                      </div>
                      <dl className="mt-1.5 grid grid-cols-[52px_1fr] gap-x-2 gap-y-0.5 text-[13px]">
                        <dt className="text-ink-3">Reads</dt>
                        <dd className="text-ink-2">{s.reads}</dd>
                        <dt className="text-ink-3">Does</dt>
                        <dd className="text-ink-2">{s.does}</dd>
                      </dl>
                      {r && r.logs.length > 0 && (
                        <ul className="mt-2.5 flex flex-col gap-1.5">
                          {r.logs.map((l, j) => (
                            <li
                              key={j}
                              className={cx(
                                "rounded-md border-l-2 bg-paper px-3 py-2 text-[13px] text-ink-2",
                                l.tone === "urgent" ? "border-urgent" : l.tone === "watch" ? "border-watch" : l.tone === "safe" ? "border-safe" : l.tone === "note" ? "border-note" : "border-rule",
                              )}
                            >
                              {l.agent !== s.agent && <span className="mr-1.5 font-medium text-ink">{l.agent}:</span>}
                              {l.summary}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>

            {!running && (
              <footer className="flex items-center justify-between gap-3 border-t border-rule-2 px-6 py-4">
                <p className="text-[13px] text-ink-3">Everything above is also in the agent log.</p>
                <Button variant="secondary" onClick={() => setOpen(false)}>
                  Done
                </Button>
              </footer>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function StatusBadge({ status }: { status: Status }) {
  if (status === "running") return <Badge tone="note">running</Badge>;
  if (status === "done")
    return (
      <Badge tone="safe">
        <Check size={11} className="mr-1" aria-hidden /> done
      </Badge>
    );
  if (status === "failed") return <Badge tone="urgent">failed</Badge>;
  return (
    <Badge>
      <CircleDashed size={11} className="mr-1" aria-hidden /> queued
    </Badge>
  );
}
