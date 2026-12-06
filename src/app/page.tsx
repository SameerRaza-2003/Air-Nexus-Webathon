import { ArrowRight } from "lucide-react";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui";
import { getSessionEmail } from "@/lib/session";

const log = [
  { agent: "Deadlines", text: "Pulled 14 items from Classroom. Added “DB Project Phase 2” to your calendar, due Fri 11:59 pm.", tone: "note" as const },
  { agent: "Alerts", text: "OOP Quiz 3 is tomorrow at 9:30. You have not opened the lecture 7 slides.", tone: "urgent" as const },
  { agent: "Planner", text: "Calculus moved to the top: 58% so far, 3 credit hours, final in 11 days.", tone: "watch" as const },
  { agent: "Internships", text: "Systems Ltd. summer internship matches your CV at 82%. Application sent with your CV.", tone: "safe" as const },
  { agent: "Hamkhayal", text: "Two people in BSCS-5 rate Past Lives five stars and run on Sundays.", tone: "plain" as const },
];

const pillars = [
  {
    n: "01",
    title: "Nothing due slips past",
    body: "Every assignment, quiz and project in Google Classroom lands on your calendar with reminders, including the quiz your teacher only mentioned in an announcement.",
  },
  {
    n: "02",
    title: "Study where your marks are thin",
    body: "Sync your grade report from the AU portal. Saathi ranks subjects by how much they need you and blocks study time around your classes.",
  },
  {
    n: "03",
    title: "Internships, applied for",
    body: "It reads internship mail in your student inbox, scores each one against your CV and sends the application itself when all it needs is an email.",
  },
  {
    n: "04",
    title: "Find your people",
    body: "Hamkhayal matches you with students who share your music, films, books and weekend habits, built from Spotify, Letterboxd, Strava and Goodreads.",
  },
];

export default async function Landing() {
  if (await getSessionEmail()) redirect("/today");
  return (
    <main className="mx-auto max-w-6xl px-5 md:px-10">
      <header className="flex items-center justify-between py-6">
        <span className="display text-[30px]">Saathi</span>
        <a href="/api/auth/login" className="text-[14px] font-medium underline-offset-4 hover:underline">
          Sign in
        </a>
      </header>

      <section className="grid gap-12 border-t border-rule pt-14 pb-20 md:grid-cols-[1.15fr_1fr] md:gap-16">
        <div className="rise">
          <p className="eyebrow mb-5">For students at Air University</p>
          <h1 className="display text-[56px] md:text-[84px]">
            Your semester,
            <br />
            <em className="text-urgent">watched over.</em>
          </h1>
          <p className="mt-6 max-w-lg text-[17px] leading-relaxed text-ink-2">
            Saathi is a small team of agents that reads Classroom, your portal and your inbox so you don&apos;t have to,
            and tells you what matters before it becomes a problem.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <a
              href="/api/auth/login"
              className="inline-flex h-12 items-center gap-2 rounded-md bg-ink px-5 text-[15px] font-medium text-paper transition-colors hover:bg-ink-2"
            >
              Continue with your AU Google account <ArrowRight size={16} aria-hidden />
            </a>
            <span className="text-[13px] text-ink-3">Read-only for Classroom. You approve anything it sends.</span>
          </div>
        </div>

        <figure className="rise rounded-lg border border-rule bg-sheet" style={{ animationDelay: "120ms" }}>
          <figcaption className="flex items-center justify-between border-b border-rule-2 px-5 py-3">
            <span className="eyebrow">Agent log · this morning</span>
            <span className="num text-[12px] text-ink-3">07:00</span>
          </figcaption>
          <ol className="divide-y divide-rule-2">
            {log.map((l) => (
              <li key={l.agent} className="grid grid-cols-[104px_1fr] gap-3 px-5 py-4">
                <Badge tone={l.tone} className="justify-self-start">
                  {l.agent}
                </Badge>
                <p className="text-[14px] leading-snug text-ink-2">{l.text}</p>
              </li>
            ))}
          </ol>
        </figure>
      </section>

      <section className="grid border-t border-rule md:grid-cols-4">
        {pillars.map((p, i) => (
          <article key={p.n} className={`py-8 md:px-6 ${i > 0 ? "border-t border-rule md:border-l md:border-t-0" : "md:pl-0"}`}>
            <p className="num text-[12px] text-ink-3">{p.n}</p>
            <h2 className="display mt-3 text-[28px]">{p.title}</h2>
            <p className="mt-3 text-[14px] leading-relaxed text-ink-2">{p.body}</p>
          </article>
        ))}
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-rule py-8 text-[13px] text-ink-3">
        <span>Built at Air Webathon &rsquo;26, C Block Labs, E-9.</span>
        <span className="num">v0.1</span>
      </footer>
    </main>
  );
}
