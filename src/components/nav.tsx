"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarClock, GraduationCap, Briefcase, Users, Sun, Settings, LogOut } from "lucide-react";
import { cx } from "./ui";

const items = [
  { href: "/today", label: "Today", icon: Sun },
  { href: "/deadlines", label: "Deadlines", icon: CalendarClock },
  { href: "/grades", label: "Grades", icon: GraduationCap },
  { href: "/hamkhayal", label: "Hamkhayal", icon: Users },
  { href: "/internships", label: "Internships", icon: Briefcase },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Nav({ name, email, image }: { name: string; email: string; image?: string | null }) {
  const path = usePathname();
  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-rule bg-sheet md:sticky md:top-0 md:h-dvh md:w-60 md:border-b-0 md:border-r">
      <div className="flex items-center justify-between px-5 py-5 md:block">
        <Link href="/today" className="flex items-baseline gap-2" aria-label="Saathi home">
          <span className="display text-[30px]">Saathi</span>
          <span className="eyebrow hidden md:inline">AU</span>
        </Link>
      </div>
      <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible md:pb-0">
        {items.map(({ href, label, icon: Icon }) => {
          const active = path === href || path.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cx(
                "flex h-10 shrink-0 items-center gap-3 rounded-md px-3 text-[14px] transition-colors duration-150",
                active ? "bg-ink text-paper" : "text-ink-2 hover:bg-rule-2 hover:text-ink",
              )}
            >
              <Icon size={16} strokeWidth={1.75} aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto hidden border-t border-rule-2 px-5 py-4 md:block">
        <div className="flex items-center gap-3">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image} alt="" className="size-8 rounded-full border border-rule" referrerPolicy="no-referrer" />
          ) : (
            <span className="grid size-8 place-items-center rounded-full bg-rule-2 text-[13px]">{name.slice(0, 1)}</span>
          )}
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium">{name}</p>
            <p className="truncate text-[12px] text-ink-3">{email}</p>
          </div>
        </div>
        <a
          href="/api/auth/logout"
          className="mt-3 inline-flex h-9 items-center gap-2 rounded-md px-2 text-[13px] text-ink-3 hover:bg-rule-2 hover:text-ink"
        >
          <LogOut size={14} aria-hidden /> Sign out
        </a>
      </div>
    </aside>
  );
}
