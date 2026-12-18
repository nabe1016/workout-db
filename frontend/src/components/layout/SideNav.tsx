"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Dumbbell, BookOpen, BarChart2, Scale } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", icon: Home, label: "ホーム" },
  { href: "/exercises", icon: Dumbbell, label: "種目" },
  { href: "/routines", icon: BookOpen, label: "マイセット" },
  { href: "/sessions", icon: BarChart2, label: "記録" },
  { href: "/body-metrics", icon: Scale, label: "体重" },
];

export function SideNav() {
  const pathname = usePathname();
  return (
    <aside
      className="hidden lg:flex flex-col w-56 min-h-screen sticky top-0 p-4 gap-1"
      style={{
        background: "var(--color-surface)",
        borderRight: "1px solid var(--color-border)",
      }}
    >
      <div className="flex items-center gap-2 mb-6 px-2 py-3">
        <Dumbbell size={24} style={{ color: "var(--color-primary-text)" }} />
        <span className="font-bold text-lg">Workout DB</span>
      </div>
      {NAV_ITEMS.map(({ href, icon: Icon, label }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors min-h-[44px]"
            style={{
              background: active ? "var(--color-surface-high)" : "transparent",
              color: active ? "var(--color-primary-text)" : "var(--color-text-muted)",
            }}
          >
            <Icon size={18} />
            <span className="text-sm font-medium">{label}</span>
          </Link>
        );
      })}
    </aside>
  );
}
