import { desc, eq } from "drizzle-orm";
import { db, agentRuns } from "@/db";
import { Badge, Card, CardHeader, Empty } from "./ui";
import { fmt } from "@/lib/time";

export async function AgentLog({ email, limit = 12 }: { email: string; limit?: number }) {
  const runs = await db.query.agentRuns.findMany({
    where: eq(agentRuns.userEmail, email),
    orderBy: desc(agentRuns.createdAt),
    limit,
  });
  return (
    <Card>
      <CardHeader eyebrow="What your agents did" title="Agent log" />
      {runs.length === 0 ? (
        <Empty title="Quiet so far">Run the agents and every action they take shows up here, with the reason.</Empty>
      ) : (
        <ol className="divide-y divide-rule-2">
          {runs.map((r) => (
            <li key={r.id} className="grid grid-cols-[92px_1fr] gap-3 px-5 py-3.5">
              <div className="flex flex-col items-start gap-1.5">
                <Badge tone={r.tone}>{r.agent}</Badge>
                <span className="num text-[11px] text-ink-3">{fmt(r.createdAt, "d MMM HH:mm")}</span>
              </div>
              <p className="text-[14px] leading-snug text-ink-2">{r.summary}</p>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
