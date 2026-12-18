"use client";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { ScheduleResponse, ScheduleDay } from "@/types/api";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorRetry } from "@/components/ui/ErrorRetry";

const DAY_NAMES = ["日", "月", "火", "水", "木", "金", "土"];

export default function SchedulePage() {
  const { data, isLoading, isError, error, refetch } = useQuery<ScheduleResponse>({
    queryKey: ["schedule"],
    queryFn: () => apiFetch<ScheduleResponse>("/schedule"),
  });

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }
  if (isError) {
    return <ErrorRetry message={(error as Error).message} onRetry={() => refetch()} />;
  }

  const schedule: ScheduleDay[] = data?.schedule ?? [];

  return (
    <div className="flex flex-col gap-3">
      <h1 className="text-lg font-bold">週間スケジュール</h1>
      {schedule.map((s) => (
        <div
          key={s.day_of_week}
          className="flex items-center justify-between p-4 rounded-[var(--radius-card)] min-h-[56px]"
          style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
        >
          <span className="font-medium w-6">{DAY_NAMES[s.day_of_week]}</span>
          {s.my_set_name ? (
            <span>{s.my_set_name}</span>
          ) : (
            <span style={{ color: "var(--color-text-muted)" }}>休養日</span>
          )}
        </div>
      ))}
    </div>
  );
}
