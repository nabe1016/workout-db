"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { SessionDetailResponse, SessionExercise, ToggleSetResult } from "@/types/api";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorRetry } from "@/components/ui/ErrorRetry";

function SetButton({
  seId,
  setNum,
  completed,
  onToggle,
}: {
  seId: number;
  setNum: number;
  completed: boolean;
  onToggle: (seId: number, setNum: number) => void;
}) {
  return (
    <button
      onClick={() => onToggle(seId, setNum)}
      className="rounded text-xs font-bold min-h-[44px] min-w-[44px]"
      style={{
        background: completed ? "var(--color-accent)" : "var(--color-surface-high)",
        color: completed ? "#000" : "var(--color-text-muted)",
      }}
    >
      {setNum}
    </button>
  );
}

function getSetCompleted(ex: SessionExercise, n: number): boolean {
  const key = `set${n}_completed` as keyof SessionExercise;
  return !!ex[key];
}

export function SessionDetailScreen({ sessionId }: { sessionId: number }) {
  const qc = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useQuery<SessionDetailResponse>({
    queryKey: ["session", sessionId],
    queryFn: () => apiFetch<SessionDetailResponse>(`/sessions/${sessionId}`),
  });

  const toggle = useMutation<
    ToggleSetResult,
    Error,
    { seId: number; setNum: number },
    { prev: SessionDetailResponse | undefined }
  >({
    mutationFn: ({ seId, setNum }) =>
      apiFetch<ToggleSetResult>(`/session-exercises/${seId}/toggle-set`, {
        method: "POST",
        body: JSON.stringify({ set_num: setNum }),
      }),
    onMutate: async ({ seId, setNum }) => {
      await qc.cancelQueries({ queryKey: ["session", sessionId] });
      const prev = qc.getQueryData<SessionDetailResponse>(["session", sessionId]);
      if (prev) {
        const key = `set${setNum}_completed` as keyof SessionExercise;
        qc.setQueryData<SessionDetailResponse>(["session", sessionId], {
          ...prev,
          exercises: prev.exercises.map((ex) =>
            ex.id === seId ? { ...ex, [key]: !ex[key] } : ex
          ),
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        qc.setQueryData(["session", sessionId], ctx.prev);
      }
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["session", sessionId] });
    },
  });

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-24 w-full" />
        ))}
      </div>
    );
  }
  if (isError) {
    return <ErrorRetry message={(error as Error).message} onRetry={() => refetch()} />;
  }
  if (!data) return null;

  const { session, exercises, category_exp } = data;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-lg font-bold">{session.session_date}</h1>
        <div className="flex gap-3 mt-2 text-sm flex-wrap">
          <span style={{ color: "var(--color-upper)" }}>
            上肢 {category_exp.上肢.toLocaleString()} EXP
          </span>
          <span style={{ color: "var(--color-lower)" }}>
            下肢 {category_exp.下肢.toLocaleString()} EXP
          </span>
          <span style={{ color: "var(--color-core)" }}>
            体幹 {category_exp.体幹.toLocaleString()} EXP
          </span>
        </div>
      </div>

      {exercises
        .filter((ex) => !ex.skipped)
        .map((ex) => (
          <div
            key={ex.id}
            className="p-4 rounded-[var(--radius-card)]"
            style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
          >
            <div className="flex items-start justify-between mb-2">
              <div>
                <span className="font-medium">{ex.exercise_name}</span>
                <span className="ml-2 text-xs" style={{ color: "var(--color-text-muted)" }}>
                  {ex.body_part}
                </span>
              </div>
              <span className="text-sm font-bold" style={{ color: "var(--color-primary)" }}>
                {(ex.exp_earned ?? 0).toLocaleString()} EXP
              </span>
            </div>

            <div className="text-xs mb-3" style={{ color: "var(--color-text-muted)" }}>
              {ex.weight_setting ?? "—"} kg × {ex.reps} reps
              {ex.bar_weight ? ` (バー ${ex.bar_weight}kg)` : ""}
            </div>

            <div className="flex gap-2">
              {[1, 2, 3].map((n) => (
                <SetButton
                  key={n}
                  seId={ex.id}
                  setNum={n}
                  completed={getSetCompleted(ex, n)}
                  onToggle={(seId, setNum) => toggle.mutate({ seId, setNum })}
                />
              ))}
            </div>

            {ex.prev_weight != null && (
              <div className="mt-2 text-xs" style={{ color: "var(--color-text-muted)" }}>
                前回: {ex.prev_weight}kg × {ex.prev_reps}reps × {ex.prev_sets}セット
              </div>
            )}
          </div>
        ))}
    </div>
  );
}
