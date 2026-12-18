"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { ScheduleResponse, ScheduleDay, RoutinesResponse } from "@/types/api";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorRetry } from "@/components/ui/ErrorRetry";
import { useState } from "react";
import { Check } from "lucide-react";

const DAY_NAMES = ["日", "月", "火", "水", "木", "金", "土"];

function ScheduleRow({
  day,
  routines,
}: {
  day: ScheduleDay;
  routines: { id: number; name: string; location: string }[];
}) {
  const qc = useQueryClient();
  const [saved, setSaved] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(day.my_set_id);
  const [location, setLocation] = useState(day.location ?? "gym");

  const mutation = useMutation<unknown, Error, void>({
    mutationFn: () =>
      apiFetch(`/schedule/${day.day_of_week}`, {
        method: "PUT",
        body: JSON.stringify({ my_set_id: selectedId, location }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["schedule"] });
      qc.invalidateQueries({ queryKey: ["home"] });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    },
  });

  const isDirty = selectedId !== day.my_set_id || location !== (day.location ?? "gym");

  return (
    <div
      className="flex flex-wrap items-center gap-2 p-3 rounded-[var(--radius-card)]"
      style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
    >
      <span
        className="w-6 font-bold text-sm shrink-0"
        style={{ color: "var(--color-primary)" }}
      >
        {DAY_NAMES[day.day_of_week]}
      </span>

      <select
        value={selectedId ?? ""}
        onChange={(e) => setSelectedId(e.target.value ? Number(e.target.value) : null)}
        className="flex-1 min-w-[120px] px-2 py-1.5 rounded-lg text-sm min-h-[44px]"
        style={{
          background: "var(--color-surface-high)",
          color: "var(--color-text)",
          border: "1px solid var(--color-border)",
        }}
      >
        <option value="">休養日</option>
        {routines.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </select>

      <select
        value={location}
        onChange={(e) => setLocation(e.target.value)}
        className="px-2 py-1.5 rounded-lg text-sm min-h-[44px]"
        style={{
          background: "var(--color-surface-high)",
          color: "var(--color-text)",
          border: "1px solid var(--color-border)",
        }}
      >
        <option value="gym">ジム</option>
        <option value="home">自宅</option>
      </select>

      <button
        disabled={!isDirty || mutation.isPending}
        onClick={() => mutation.mutate()}
        className="px-3 py-1.5 rounded-lg text-sm min-h-[44px] font-medium transition-opacity"
        style={{
          background: saved
            ? "var(--color-accent)"
            : isDirty
            ? "var(--color-primary)"
            : "var(--color-surface-high)",
          color: isDirty || saved ? "#fff" : "var(--color-text-muted)",
          opacity: mutation.isPending ? 0.6 : 1,
        }}
      >
        {saved ? <Check size={16} /> : "保存"}
      </button>
    </div>
  );
}

export default function SchedulePage() {
  const scheduleQ = useQuery<ScheduleResponse>({
    queryKey: ["schedule"],
    queryFn: () => apiFetch<ScheduleResponse>("/schedule"),
  });
  const routinesQ = useQuery<RoutinesResponse>({
    queryKey: ["routines"],
    queryFn: () => apiFetch<RoutinesResponse>("/routines"),
  });

  if (scheduleQ.isLoading || routinesQ.isLoading) {
    return (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }
  if (scheduleQ.isError) {
    return <ErrorRetry message={(scheduleQ.error as Error).message} onRetry={() => scheduleQ.refetch()} />;
  }

  const schedule = scheduleQ.data?.schedule ?? [];
  const routines = routinesQ.data?.routines ?? [];

  return (
    <div className="flex flex-col gap-3">
      <div>
        <h1 className="text-lg font-bold">週間スケジュール</h1>
        <p className="text-xs mt-1" style={{ color: "var(--color-text-muted)" }}>
          曜日ごとにデフォルトルーティンを設定できます
        </p>
      </div>
      {schedule.map((day) => (
        <ScheduleRow key={day.day_of_week} day={day} routines={routines} />
      ))}
    </div>
  );
}
