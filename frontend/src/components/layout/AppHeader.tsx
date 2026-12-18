import { Dumbbell } from "lucide-react";

export function AppHeader() {
  return (
    <header
      className="lg:hidden sticky top-0 z-30 flex items-center gap-2 px-4 py-3"
      style={{
        background: "var(--color-background)",
        borderBottom: "1px solid var(--color-border)",
      }}
    >
      <Dumbbell size={22} style={{ color: "var(--color-primary-text)" }} />
      <span className="font-bold text-base">Workout DB</span>
    </header>
  );
}
