"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Dumbbell, BookOpen, BarChart2 } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", icon: Home, label: "ホーム" },
  { href: "/exercises", icon: Dumbbell, label: "種目" },
  { href: "/routines", icon: BookOpen, label: "マイセット" },
  { href: "/sessions", icon: BarChart2, label: "記録" },
];

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 flex"
      style={{
        background: "var(--color-surface)",
        borderTop: "1px solid var(--color-border)",
      }}
    >
      {NAV_ITEMS.map(({ href, icon: Icon, label }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className="flex-1 flex flex-col items-center justify-center gap-0.5 py-2 min-h-[56px]"
            style={{ color: active ? "var(--color-primary-text)" : "var(--color-text-muted)" }}
          >
            <Icon size={22} />
            <span className="text-[10px]">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
