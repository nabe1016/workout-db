"use client";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { RoutineSummary, RoutinesResponse } from "@/types/api";
import Link from "next/link";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorRetry } from "@/components/ui/ErrorRetry";

export default function RoutinesPage() {
  const { data, isLoading, isError, error, refetch } = useQuery<RoutinesResponse>({
    queryKey: ["routines"],
    queryFn: () => apiFetch<RoutinesResponse>("/routines"),
  });

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }
  if (isError) {
    return <ErrorRetry message={(error as Error).message} onRetry={() => refetch()} />;
  }

  const routines: RoutineSummary[] = data?.routines ?? [];

  return (
    <div className="flex flex-col gap-3">
      <h1 className="text-lg font-bold">マイセット</h1>
      {routines.map((r) => (
        <Link
          key={r.id}
          href={`/routines/${r.id}`}
          className="flex items-center justify-between p-4 rounded-[var(--radius-card)] min-h-[56px]"
          style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
        >
          <div>
            <span className="font-medium">{r.name}</span>
            <span className="ml-2 text-xs" style={{ color: "var(--color-text-muted)" }}>
              {r.location}
            </span>
          </div>
          <span className="text-sm" style={{ color: "var(--color-text-muted)" }}>
            {r.exercise_count}種目
          </span>
        </Link>
      ))}
    </div>
  );
}
