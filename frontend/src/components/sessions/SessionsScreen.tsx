"use client";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { SessionSummary, SessionsResponse } from "@/types/api";
import Link from "next/link";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorRetry } from "@/components/ui/ErrorRetry";
import { SessionCalendar } from "./SessionCalendar";

export function SessionsScreen() {
  const { data, isLoading, isError, error, refetch } = useQuery<SessionsResponse>({
    queryKey: ["sessions"],
    queryFn: () => apiFetch<SessionsResponse>("/sessions"),
  });

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 10 }, (_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }
  if (isError) {
    return <ErrorRetry message={(error as Error).message} onRetry={() => refetch()} />;
  }

  const sessions: SessionSummary[] = data?.sessions ?? [];
  const todayISO = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });

  return (
    <div>
      <h1 className="text-lg font-bold mb-4">トレーニング記録</h1>
      <div className="mb-4">
        <SessionCalendar sessions={sessions} todayISO={todayISO} />
      </div>
      <div className="flex flex-col gap-2">
        {sessions.map((s) => (
          <Link
            key={s.id}
            href={`/sessions/${s.id}`}
            className="flex items-center justify-between p-4 rounded-[var(--radius-card)] min-h-[56px]"
            style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
          >
            <div>
              <span className="font-medium">{s.session_date}</span>
              <span className="ml-2 text-sm" style={{ color: "var(--color-text-muted)" }}>
                ({s.day_of_week})
              </span>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <span style={{ color: "var(--color-text-muted)" }}>{s.exercise_count}種目</span>
              <span className="font-bold" style={{ color: "var(--color-primary-text)" }}>
                {(s.total_exp ?? 0).toLocaleString()} EXP
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
