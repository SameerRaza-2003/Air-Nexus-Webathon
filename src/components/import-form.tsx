"use client";

import { useActionState } from "react";
import { Loader2, ImagePlus } from "lucide-react";
import { Button, textareaClass } from "./ui";
import type { ActionResult } from "./action-button";

export function ImportForm({ action }: { action: (prev: ActionResult, form: FormData) => Promise<ActionResult> }) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="flex flex-col gap-3 px-5 py-4">
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-medium text-ink-2">Paste the page (Ctrl+A, Ctrl+C on the portal)</span>
        <textarea name="text" className={textareaClass} placeholder="CS-301 Operating Systems  Quiz 1  7 / 10 …" />
      </label>
      <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink-2">
        <ImagePlus size={16} aria-hidden />
        <span>or attach a screenshot</span>
        <input type="file" name="image" accept="image/*" className="text-[12px] file:mr-2 file:rounded file:border file:border-rule file:bg-paper file:px-2 file:py-1" />
      </label>
      <div className="flex items-center gap-3">
        <Button disabled={pending} variant="secondary">
          {pending && <Loader2 size={15} className="animate-spin" aria-hidden />}
          {pending ? "Reading…" : "Import marks"}
        </Button>
        <p role="status" aria-live="polite" className={state?.ok === false ? "text-[12px] text-urgent" : "text-[12px] text-ink-3"}>
          {state?.message}
        </p>
      </div>
    </form>
  );
}
