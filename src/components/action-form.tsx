"use client";

import { useActionState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Button, cx } from "./ui";
import type { ActionResult } from "./action-button";

/** A form bound to a server action, with pending state and an inline result message. */
export function ActionForm({
  action,
  submit,
  pending,
  children,
  variant = "secondary",
  className,
  row,
}: {
  action: (prev: ActionResult, form: FormData) => Promise<ActionResult>;
  submit: ReactNode;
  pending: string;
  children?: ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "urgent";
  className?: string;
  row?: boolean;
}) {
  const [state, formAction, isPending] = useActionState(action, null);
  return (
    <form action={formAction} className={cx("flex flex-col gap-3", className)}>
      <div className={cx(row ? "flex flex-wrap items-end gap-2" : "flex flex-col gap-3")}>
        {children}
        <Button variant={variant} disabled={isPending} aria-busy={isPending} className={row ? "" : "self-start"}>
          {isPending && <Loader2 size={15} className="animate-spin" aria-hidden />}
          {isPending ? pending : submit}
        </Button>
      </div>
      {state?.message && (
        <p role="status" aria-live="polite" className={state.ok ? "text-[12px] text-safe" : "text-[12px] text-urgent"}>
          {state.message}
        </p>
      )}
    </form>
  );
}
