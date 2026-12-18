"use client";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { RoutineDetailResponse } from "@/types/api";
import { useParams } from "next/navigation";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorRetry } from "@/components/ui/ErrorRetry";

export default function RoutineDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, isError, error, refetch } = useQuery<RoutineDetailResponse>({
    queryKey: ["routine", id],
    queryFn: () => apiFetch<RoutineDetailResponse>(`/routines/${id}`),
  });

  if (isLoading) return <Skeleton className="h-48 w-full" />;
  if (isError) {
    return <ErrorRetry message={(error as Error).message} onRetry={() => refetch()} />;
  }
  if (!data) return null;

  const { routine, exercises } = data;

  return (
    <div className="flex flex-col gap-3">
      <h1 className="text-lg font-bold">{routine.name}</h1>
      <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>
        {routine.location}
      </p>
      {exercises.map((e) => (
        <div
          key={e.id}
          className="p-3 rounded-[var(--radius-card)]"
          style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
        >
          <span className="font-medium">{e.exercise_name}</span>
          {e.body_part && (
            <span className="ml-2 text-xs" style={{ color: "var(--color-text-muted)" }}>
              {e.body_part}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
