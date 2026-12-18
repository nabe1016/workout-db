"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { SessionSummary, SessionsResponse } from "@/types/api";
import { Skeleton } from "@/components/ui/Skeleton";

interface Props {
  sessions: SessionSummary[];
}

export function RecentSessionsCard({ sessions: initialSessions }: Props) {
  const needsFallback = initialSessions.length === 0;
  const { data } = useQuery<SessionsResponse>({
    queryKey: ["sessions", "recent3"],
    queryFn: () => apiFetch<SessionsResponse>("/sessions"),
    enabled: needsFallback,
  });

  const sessions = needsFallback
    ? (data?.sessions?.slice(0, 3) ?? [])
    : initialSessions.slice(0, 3);

  if (needsFallback && !data) {
    return (
      <div
        className="rounded-[var(--radius-card)] p-4"
        style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
      >
        <h3 className="text-sm font-semibold mb-3">直近のセッション</h3>
        <div className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className="rounded-[var(--radius-card)] p-4"
      style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold">直近のセッション</h3>
        <Link href="/sessions" className="text-xs" style={{ color: "var(--color-primary-text)" }}>
          すべて見る
        </Link>
      </div>
      {sessions.length === 0 ? (
        <p className="text-sm py-3 text-center" style={{ color: "var(--color-text-muted)" }}>
          まだ記録がありません
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {sessions.map((s) => (
            <Link
              key={s.id}
              href={`/sessions/${s.id}`}
              className="flex items-center justify-between p-3 rounded-lg min-h-[44px]"
              style={{ background: "var(--color-surface-high)" }}
            >
              <div>
                <span className="text-sm font-medium">{s.session_date}</span>
                <span className="ml-2 text-xs" style={{ color: "var(--color-text-muted)" }}>
                  ({s.day_of_week})
                </span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <span style={{ color: "var(--color-text-muted)" }}>{s.exercise_count}種目</span>
                <span style={{ color: "var(--color-primary-text)" }} className="font-bold">
                  {s.total_exp.toLocaleString()} EXP
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
