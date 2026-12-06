"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "./ui";
import type { ReactNode } from "react";

export type ActionResult = { ok: boolean; message: string } | null;

export function ActionButton({
  action,
  children,
  pending,
  variant = "primary",
  fields,
}: {
  action: (prev: ActionResult, form: FormData) => Promise<ActionResult>;
  children: ReactNode;
  pending: string;
  variant?: "primary" | "secondary" | "ghost" | "urgent";
  fields?: Record<string, string>;
}) {
  const [state, formAction, isPending] = useActionState(action, null);
  return (
    <form action={formAction} className="flex flex-col items-start gap-1.5">
      {fields && Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <Button variant={variant} disabled={isPending} aria-busy={isPending}>
        {isPending && <Loader2 size={15} className="animate-spin" aria-hidden />}
        {isPending ? pending : children}
      </Button>
      <p role="status" aria-live="polite" className={state?.ok === false ? "text-[12px] text-urgent" : "text-[12px] text-ink-3"}>
        {state?.message}
      </p>
    </form>
  );
}
