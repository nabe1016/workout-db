"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { SessionDetailResponse, SessionExercise, ToggleSetResult } from "@/types/api";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorRetry } from "@/components/ui/ErrorRetry";
import { Trash2 } from "lucide-react";

function getSetCompleted(ex: SessionExercise, n: number): boolean {
  const key = `set${n}_completed` as keyof SessionExercise;
  return !!ex[key];
}

/** ユニラテラル種目は左右ペアで表示（1左/1右 … 5左/5右）、通常は最大3セット */
function buildSetNums(ex: SessionExercise): number[] {
  if (ex.unilateral_type) {
    // セット6まで常時表示、セット7-10は前のセットが完了済みなら表示
    const nums = [1, 2, 3, 4, 5, 6];
    for (const n of [7, 8, 9, 10]) {
      if (getSetCompleted(ex, n - 1) || getSetCompleted(ex, n)) {
        nums.push(n);
      }
    }
    return nums;
  }
  // 通常種目：完了済みの最大セット番号まで + 1（最大3）
  const done = [1, 2, 3].filter((n) => getSetCompleted(ex, n));
  const max = done.length < 3 ? done.length + 1 : 3;
  return Array.from({ length: max }, (_, i) => i + 1);
}

function SetButton({
  ex,
  setNum,
  onToggle,
}: {
  ex: SessionExercise;
  setNum: number;
  onToggle: (seId: number, setNum: number) => void;
}) {
  const completed = getSetCompleted(ex, setNum);
  let label = String(setNum);
  if (ex.unilateral_type) {
    const pairNum = Math.ceil(setNum / 2);
    const limb = ex.unilateral_type === "foot" ? "足" : "手";
    const side = setNum % 2 === 1 ? "左" : "右";
    label = `${pairNum}${side}${limb}`;
  }
  return (
    <button
      onClick={() => onToggle(ex.id, setNum)}
      className="rounded text-xs font-bold min-h-[44px] px-2"
      style={{
        minWidth: ex.unilateral_type ? "3.2rem" : "2.75rem",
        background: completed ? "var(--color-accent)" : "var(--color-surface-high)",
        color: completed ? "#000" : "var(--color-text-muted)",
      }}
    >
      {label}
    </button>
  );
}

function DeleteButton({ sessionId }: { sessionId: number }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const del = useMutation({
    mutationFn: () =>
      apiFetch(`/sessions/${sessionId}`, { method: "DELETE" }),
    onSuccess: () => router.replace("/sessions"),
    onError: (err: Error) => setErrorMsg(err.message),
  });

  if (errorMsg) {
    return (
      <span className="text-xs" style={{ color: "var(--color-danger)" }}>
        {errorMsg}
      </span>
    );
  }

  if (confirming) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>削除しますか？</span>
        <button
          onClick={() => del.mutate()}
          disabled={del.isPending}
          className="text-xs font-semibold px-3 py-2 rounded-md min-h-[36px]"
          style={{ background: "var(--color-danger)", color: "#fff", opacity: del.isPending ? 0.6 : 1 }}
        >
          削除
        </button>
        <button
          onClick={() => setConfirming(false)}
          className="text-xs px-3 py-2 rounded-md min-h-[36px]"
          style={{ background: "var(--color-surface-high)", color: "var(--color-text-muted)" }}
        >
          キャンセル
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={() => setConfirming(true)}
      className="flex items-center justify-center rounded-lg"
      style={{ color: "var(--color-text-muted)", minWidth: 44, minHeight: 44 }}
      aria-label="セッションを削除"
    >
      <Trash2 size={20} />
    </button>
  );
}

export function SessionDetailScreen({ sessionId }: { sessionId: number }) {
  const router = useRouter();
  const [finishing, setFinishing] = useState(false);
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
    onSuccess: (result, { seId }) => {
      // サーバーから返ってきたexp・category_expで即時同期（refetch前に反映）
      qc.setQueryData<SessionDetailResponse>(["session", sessionId], (old) => {
        if (!old) return old;
        return {
          ...old,
          session: { ...old.session, total_exp: result.session_total_exp },
          category_exp: result.category_exp,
          exercises: old.exercises.map((ex) =>
            ex.id === seId ? { ...ex, exp_earned: result.exp_earned } : ex
          ),
        };
      });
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

  async function handleFinish() {
    setFinishing(true);
    try {
      await apiFetch(`/sessions/${sessionId}/finish`, { method: "POST", body: JSON.stringify({}) });
      router.push(`/sessions/${sessionId}/results`);
    } catch {
      // If results page not ready, just refresh
      qc.invalidateQueries({ queryKey: ["session", sessionId] });
    } finally {
      setFinishing(false);
    }
  }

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
  const totalExp = session.total_exp ?? 0;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="flex items-baseline justify-between">
          <h1 className="text-lg font-bold">{session.session_date}</h1>
          <div className="flex items-center gap-3">
            <span className="font-bold text-lg" style={{ color: "var(--color-primary-text)" }}>
              {totalExp.toLocaleString()} EXP
            </span>
            {!session.finished_at && (
              <DeleteButton sessionId={sessionId} />
            )}
          </div>
        </div>
        <div className="flex gap-3 mt-2 text-xs flex-wrap">
          <span style={{ color: "var(--color-upper)" }}>上肢 {category_exp.上肢.toLocaleString()}</span>
          <span style={{ color: "var(--color-lower)" }}>下肢 {category_exp.下肢.toLocaleString()}</span>
          <span style={{ color: "var(--color-core)" }}>体幹 {category_exp.体幹.toLocaleString()}</span>
        </div>
      </div>

      {exercises
        .filter((ex) => !ex.skipped)
        .map((ex) => {
          const setNums = buildSetNums(ex);
          return (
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
                    {ex.unilateral_type && " ・片側"}
                  </span>
                </div>
                <span className="text-sm font-bold" style={{ color: "var(--color-primary-text)" }}>
                  {(ex.exp_earned ?? 0).toLocaleString()} EXP
                </span>
              </div>

              <div className="text-xs mb-3" style={{ color: "var(--color-text-muted)" }}>
                {ex.weight_setting ?? "—"} kg × {ex.reps} reps
                {ex.load_mode === "low" && " (低負荷)"}
                {ex.bar_weight ? ` / バー ${ex.bar_weight}kg` : ""}
              </div>

              <div className="flex flex-wrap gap-2">
                {setNums.map((n) => (
                  <SetButton
                    key={n}
                    ex={ex}
                    setNum={n}
                    onToggle={(seId, setNum) => toggle.mutate({ seId, setNum })}
                  />
                ))}
              </div>

              {ex.prev_weight != null && (
                <div className="mt-2 text-xs" style={{ color: "var(--color-text-muted)" }}>
                  前回: {ex.prev_weight}kg × {ex.prev_reps}reps × {ex.prev_sets}セット
                  {ex.prev_mode === "low" ? " (低負荷)" : ""}
                </div>
              )}
            </div>
          );
        })}

      {/* Finish session button — hidden once finished */}
      {!data.session.finished_at && (
        <button
          onClick={handleFinish}
          disabled={finishing}
          className="w-full py-3 rounded-[var(--radius-card)] font-bold text-sm min-h-[44px] mt-2"
          style={{
            background: "var(--color-accent)",
            color: "#000",
            opacity: finishing ? 0.7 : 1,
          }}
        >
          {finishing ? "完了中..." : "セッションを完了する"}
        </button>
      )}
    </div>
  );
}
