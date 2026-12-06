"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "./ui";

export type SubTab = { href: string; label: string; count?: number; alert?: boolean };

/** Section tabs under a page header, e.g. Grades → Marks / History / Attendance. */
export function SubTabs({ tabs, label }: { tabs: SubTab[]; label: string }) {
  const path = usePathname();
  return (
    <nav aria-label={label} data-subtabs className="-mt-4 mb-8 flex gap-1 overflow-x-auto border-b border-rule">
      {tabs.map((t) => {
        const active = path === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={cx(
              "-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-3 pb-2.5 pt-1 text-[14px] transition-colors",
              active ? "border-ink font-medium text-ink" : "border-transparent text-ink-3 hover:text-ink",
            )}
          >
            {t.label}
            {t.count != null && t.count > 0 && (
              <span
                className={cx(
                  "num inline-grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px]",
                  t.alert ? "bg-urgent text-white" : "bg-rule-2 text-ink-2",
                )}
              >
                {t.count}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
