import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

type Variant = "primary" | "secondary" | "ghost" | "urgent";

const buttonBase =
  "inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 text-[14px] font-medium transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap";

const buttonVariants: Record<Variant, string> = {
  primary: "bg-ink text-paper hover:bg-ink-2",
  secondary: "border border-rule bg-sheet text-ink hover:border-ink-3",
  ghost: "text-ink-2 hover:bg-rule-2 hover:text-ink",
  urgent: "bg-urgent text-white hover:bg-[#9c330a]",
};

export function Button({
  variant = "primary",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: Variant }) {
  return <button className={cx(buttonBase, buttonVariants[variant], className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={cx(buttonBase, buttonVariants[variant], className)} {...props} />;
}

export function Card({ className, ...props }: ComponentProps<"section">) {
  return <section className={cx("rounded-lg border border-rule bg-sheet", className)} {...props} />;
}

export function CardHeader({
  title,
  eyebrow,
  action,
}: {
  title: ReactNode;
  eyebrow?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="flex items-end justify-between gap-4 border-b border-rule-2 px-5 pb-3 pt-4">
      <div>
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
      </div>
      {action}
    </header>
  );
}

export type Tone = "urgent" | "watch" | "safe" | "note" | "plain";

const toneClass: Record<Tone, string> = {
  urgent: "bg-urgent-soft text-urgent",
  watch: "bg-watch-soft text-watch",
  safe: "bg-safe-soft text-safe",
  note: "bg-note-soft text-note",
  plain: "bg-rule-2 text-ink-2",
};

export function Badge({ tone = "plain", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex h-6 items-center rounded-sm px-2 font-mono text-[11px] uppercase tracking-[0.06em] whitespace-nowrap",
        toneClass[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function PageHeader({
  eyebrow,
  title,
  lede,
  action,
}: {
  eyebrow: ReactNode;
  title: ReactNode;
  lede?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-col gap-4 border-b border-rule pb-6 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        <p className="eyebrow mb-3">{eyebrow}</p>
        <h1 className="display text-[44px] md:text-[56px]">{title}</h1>
        {lede && <p className="mt-3 text-[15px] text-ink-2">{lede}</p>}
      </div>
      {action && <div className="flex flex-wrap gap-2">{action}</div>}
    </header>
  );
}

export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: Tone }) {
  const color =
    tone === "urgent" ? "text-urgent" : tone === "watch" ? "text-watch" : tone === "safe" ? "text-safe" : "text-ink";
  return (
    <div className="flex flex-col gap-1 px-5 py-4">
      <span className="eyebrow">{label}</span>
      <span className={cx("display text-[40px]", color)}>{value}</span>
      {hint && <span className="text-[13px] text-ink-3">{hint}</span>}
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 px-5 py-10">
      <p className="display text-[26px] text-ink-2">{title}</p>
      {children && <div className="max-w-md text-[14px] text-ink-3">{children}</div>}
      {action}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium text-ink-2">{label}</span>
      {children}
      {hint && <span className="text-[12px] text-ink-3">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "h-10 w-full rounded-md border border-rule bg-paper px-3 text-[14px] text-ink placeholder:text-ink-3 focus:border-ink focus:outline-none";

export const textareaClass =
  "min-h-28 w-full rounded-md border border-rule bg-paper px-3 py-2 text-[14px] text-ink placeholder:text-ink-3 focus:border-ink focus:outline-none";
