"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/ui";

const TABS = [
  { href: "/grades", label: "Marks & study plan" },
  { href: "/grades/history", label: "Grade history" },
  { href: "/grades/attendance", label: "Attendance" },
];

export function GradesTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Grades sections" className="-mt-4 mb-8 flex gap-1 overflow-x-auto border-b border-rule">
      {TABS.map((t) => {
        const active = path === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={cx(
              "-mb-px shrink-0 border-b-2 px-3 pb-2.5 pt-1 text-[14px] transition-colors",
              active ? "border-ink font-medium text-ink" : "border-transparent text-ink-3 hover:text-ink",
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
