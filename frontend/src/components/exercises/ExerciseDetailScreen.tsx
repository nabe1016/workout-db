"use client";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { ExerciseQuickData, ExerciseProgressResponse } from "@/types/api";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorRetry } from "@/components/ui/ErrorRetry";

export function ExerciseDetailScreen({ exerciseId }: { exerciseId: number }) {
  const {
    data: detail,
    isLoading: l1,
    isError: e1,
    error: err1,
    refetch: r1,
  } = useQuery<ExerciseQuickData>({
    queryKey: ["exercise", exerciseId],
    queryFn: () => apiFetch<ExerciseQuickData>(`/exercises/${exerciseId}`),
  });

  const { data: progress, isLoading: l2 } = useQuery<ExerciseProgressResponse>({
    queryKey: ["exercise-progress", exerciseId],
    queryFn: () => apiFetch<ExerciseProgressResponse>(`/exercises/${exerciseId}/progress`),
  });

  if (l1) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (e1) {
    return <ErrorRetry message={(err1 as Error).message} onRetry={() => r1()} />;
  }

  const ex = detail?.exercise;
  const history = progress?.history ?? [];
  const orms = history.map((h) => h.one_rep_max ?? 0).filter(Boolean);
  const minOrm = orms.length ? Math.floor(Math.min(...orms) - 2) : 0;
  const maxOrm = orms.length ? Math.ceil(Math.max(...orms) + 2) : 100;

  return (
    <div className="flex flex-col gap-4">
      <div
        className="p-4 rounded-[var(--radius-card)]"
        style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
      >
        <h1 className="text-lg font-bold">{ex?.name}</h1>
        <p className="text-sm mt-1" style={{ color: "var(--color-text-muted)" }}>
          {ex?.body_part}
        </p>
        {ex?.one_rep_max != null && (
          <div className="mt-3">
            <span className="text-3xl font-bold">{ex.one_rep_max}</span>
            <span className="ml-1 text-sm" style={{ color: "var(--color-text-muted)" }}>
              kg (1RM)
            </span>
          </div>
        )}
      </div>

      {!l2 && history.length > 0 && (
        <div
          className="p-4 rounded-[var(--radius-card)]"
          style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
        >
          <h3 className="text-sm font-semibold mb-3">1RM 推移</h3>
          <ResponsiveContainer width="100%" height={160}>
            <LineChart data={history} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <XAxis dataKey="session_date" hide />
              <YAxis
                domain={[minOrm, maxOrm]}
                tick={{ fontSize: 10, fill: "var(--color-text-muted)" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  background: "var(--color-surface-high)",
                  border: "none",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
                formatter={(v) => [`${Number(v)} kg`, "1RM"]}
              />
              <Line
                type="monotone"
                dataKey="one_rep_max"
                stroke="var(--color-primary)"
                strokeWidth={2}
                dot={{ fill: "var(--color-primary)", r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {detail?.recent_sessions && detail.recent_sessions.length > 0 && (
        <div
          className="p-4 rounded-[var(--radius-card)]"
          style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
        >
          <h3 className="text-sm font-semibold mb-3">直近3セッション</h3>
          <div className="flex flex-col gap-2">
            {detail.recent_sessions.map((s) => (
              <div
                key={s.session_date}
                className="flex justify-between text-sm p-2 rounded"
                style={{ background: "var(--color-surface-high)" }}
              >
                <span>{s.session_date}</span>
                <span>
                  {s.weight != null ? `${s.weight}kg` : "—"} × {s.sets_done}セット
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
