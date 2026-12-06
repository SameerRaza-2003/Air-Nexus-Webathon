"use client";

import { useState } from "react";
import { Field, cx, inputClass } from "@/components/ui";
import { requiredSgpa } from "@/lib/grades";

/** What SGPA this semester gets the CGPA to a target. */
export function TargetCalculator({ points, hours, cgpa, defaultHours }: { points: number; hours: number; cgpa: number | null; defaultHours: number }) {
  const [next, setNext] = useState(defaultHours);
  const [target, setTarget] = useState(() => Math.min(4, Math.ceil(((cgpa ?? 3) + 0.1) * 10) / 10));
  const need = requiredSgpa(points, hours, next, target);
  const reachable = need != null && need <= 4;
  const targets = [3.0, 3.3, 3.5, 3.7].filter((t) => t > (cgpa ?? 0) - 0.3);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Target CGPA">
          <input
            type="number"
            min={1}
            max={4}
            step={0.01}
            value={target}
            onChange={(e) => setTarget(Number(e.target.value))}
            className={cx(inputClass, "num")}
          />
        </Field>
        <Field label="Credit hours this semester">
          <input type="number" min={1} max={30} value={next} onChange={(e) => setNext(Number(e.target.value))} className={cx(inputClass, "num")} />
        </Field>
      </div>
      <p className="text-[14px] text-ink-2" aria-live="polite">
        {need == null ? (
          "Enter your credit hours."
        ) : need <= 0 ? (
          <>You are already above {target.toFixed(2)}. Any passing semester keeps you there.</>
        ) : reachable ? (
          <>
            You need an SGPA of <span className="num font-semibold text-ink">{need.toFixed(2)}</span> across {next} credit hours to reach a CGPA of{" "}
            {target.toFixed(2)}.
          </>
        ) : (
          <>
            Not reachable this semester: it would take an SGPA of <span className="num font-semibold text-urgent">{need.toFixed(2)}</span>. Aim for it over two
            semesters instead.
          </>
        )}
      </p>
      {targets.length > 0 && (
        <table className="w-full text-[13px]">
          <caption className="sr-only">SGPA needed for common CGPA targets</caption>
          <thead>
            <tr className="text-left text-ink-3">
              <th className="pb-1.5 font-normal">CGPA target</th>
              <th className="pb-1.5 text-right font-normal">SGPA needed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule-2">
            {targets.map((t) => {
              const n = requiredSgpa(points, hours, next, t);
              return (
                <tr key={t}>
                  <td className="num py-1.5">{t.toFixed(2)}</td>
                  <td className={cx("num py-1.5 text-right", n != null && n > 4 ? "text-urgent" : n != null && n <= 0 ? "text-safe" : "text-ink")}>
                    {n == null ? "—" : n > 4 ? "out of reach" : n <= 0 ? "already there" : n.toFixed(2)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
