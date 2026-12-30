"use client";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { apiFetch, ApiResponseError } from "@/lib/api";
import type { SessionsResponse, SessionSummary, SessionDetailResponse, SessionExercise } from "@/types/api";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorRetry } from "@/components/ui/ErrorRetry";
import { Copy, Plus, TrendingUp, ChevronLeft } from "lucide-react";

type CreateSessionBody = { copy_from_session_id: number } | Record<string, never>;

type OverloadType = "weight" | "reps";

interface OverloadRec {
  exercise: SessionExercise;
  type: OverloadType;
  currentWeight: number | null;
  currentReps: number;
  suggestedWeight: number | null;
  suggestedReps: number;
}

function suggestNextWeight(w: number): number {
  if (w < 20) return Math.round((w + 1) * 10) / 10;
  if (w < 100) return Math.round((w + 2.5) * 10) / 10;
  return Math.round((w + 5) * 10) / 10;
}

function buildOverloadRecs(exercises: SessionExercise[]): OverloadRec[] {
  return exercises
    .filter((ex) => !ex.skipped)
    .map((ex) => {
      const reps = ex.reps ?? 0;
      const weight = ex.weight_setting ?? null;
      const type: OverloadType = reps >= 12 ? "weight" : "reps";
      return {
        exercise: ex,
        type,
        currentWeight: weight,
        currentReps: reps,
        suggestedWeight: type === "weight" && weight != null ? suggestNextWeight(weight) : null,
        suggestedReps: reps + 1,
      };
    });
}

// ── Overload recommendation screen ──────────────────────────────────────────

function OverloadScreen({
  session,
  recs,
  onConfirm,
  onBack,
  isPending,
}: {
  session: SessionSummary;
  recs: OverloadRec[];
  onConfirm: () => void;
  onBack: () => void;
  isPending: boolean;
}) {
  const weightRecs = recs.filter((r) => r.type === "weight");
  const repRecs = recs.filter((r) => r.type === "reps");

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col gap-1">
        <button
          onClick={onBack}
          className="flex items-center gap-1 text-xs w-fit"
          style={{ color: "var(--color-text-muted)" }}
        >
          <ChevronLeft size={14} />
          セッション選択に戻る
        </button>
        <div className="flex items-center gap-2 mt-1">
          <TrendingUp size={18} style={{ color: "var(--color-primary-text)" }} />
          <h1 className="text-base font-bold">プログレッシブオーバーロード提案</h1>
        </div>
        <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
          {session.session_date}（{session.day_of_week}）のセッションを元にした今回の目標
        </p>
      </div>

      {/* ❶ Weight up */}
      {weightRecs.length > 0 && (
        <section className="flex flex-col gap-2">
          <span
            className="text-xs font-semibold tracking-wide"
            style={{ color: "rgb(234, 88, 12)" }}
          >
            ❶ ウェイトアップ（12rep 達成済み）
          </span>
          {weightRecs.map((rec) => (
            <div
              key={rec.exercise.id}
              className="p-3 rounded-[var(--radius-card)]"
              style={{
                background: "rgba(249, 115, 22, 0.08)",
                border: "1px solid rgba(249, 115, 22, 0.28)",
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">{rec.exercise.exercise_name}</span>
                {rec.exercise.body_part && (
                  <span
                    className="text-xs px-2 py-0.5 rounded-full"
                    style={{
                      background: "rgba(249,115,22,0.15)",
                      color: "rgb(194,65,12)",
                    }}
                  >
                    {rec.exercise.body_part}
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex items-center gap-2 text-sm flex-wrap">
                <span style={{ color: "var(--color-text-muted)" }}>
                  {rec.currentWeight != null ? `${rec.currentWeight}kg` : "自重"} × {rec.currentReps}rep
                </span>
                <span style={{ color: "var(--color-text-muted)" }}>→</span>
                <span className="font-bold" style={{ color: "rgb(234, 88, 12)" }}>
                  {rec.suggestedWeight != null
                    ? `${rec.suggestedWeight}kg に挑戦！`
                    : "ウェイトアップを検討"}
                </span>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* ❷ Rep up */}
      {repRecs.length > 0 && (
        <section className="flex flex-col gap-2">
          <span
            className="text-xs font-semibold tracking-wide"
            style={{ color: "rgb(37, 99, 235)" }}
          >
            ❷ REP数アップ（{repRecs[0].currentReps} → {repRecs[0].currentReps + 1}rep 目標）
          </span>
          {repRecs.map((rec) => (
            <div
              key={rec.exercise.id}
              className="p-3 rounded-[var(--radius-card)]"
              style={{
                background: "rgba(59, 130, 246, 0.08)",
                border: "1px solid rgba(59, 130, 246, 0.28)",
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">{rec.exercise.exercise_name}</span>
                {rec.exercise.body_part && (
                  <span
                    className="text-xs px-2 py-0.5 rounded-full"
                    style={{
                      background: "rgba(59,130,246,0.15)",
                      color: "rgb(29,78,216)",
                    }}
                  >
                    {rec.exercise.body_part}
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex items-center gap-2 text-sm flex-wrap">
                <span style={{ color: "var(--color-text-muted)" }}>
                  {rec.currentWeight != null ? `${rec.currentWeight}kg` : "自重"} × {rec.currentReps}rep
                </span>
                <span style={{ color: "var(--color-text-muted)" }}>→</span>
                <span className="font-bold" style={{ color: "rgb(37, 99, 235)" }}>
                  {rec.suggestedReps}rep を目指そう！
                </span>
              </div>
            </div>
          ))}
        </section>
      )}

      {recs.length === 0 && (
        <p className="text-sm py-4 text-center" style={{ color: "var(--color-text-muted)" }}>
          種目情報がありません
        </p>
      )}

      {/* Confirm button */}
      <button
        onClick={onConfirm}
        disabled={isPending}
        className="w-full py-3.5 rounded-[var(--radius-card)] font-semibold text-sm transition-opacity"
        style={{
          background: "var(--color-primary)",
          color: "#fff",
          opacity: isPending ? 0.5 : 1,
        }}
      >
        {isPending ? "開始中..." : "このセッションをコピーして開始"}
      </button>
    </div>
  );
}

// ── Main page ────────────────────────────────────────────────────────────────

export default function NewSessionPage() {
  const router = useRouter();
  const [selectedSession, setSelectedSession] = useState<SessionSummary | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery<SessionsResponse>({
    queryKey: ["sessions", "recent"],
    queryFn: () => apiFetch<SessionsResponse>("/sessions?limit=8"),
  });

  const { data: detailData, isLoading: isDetailLoading } = useQuery<SessionDetailResponse>({
    queryKey: ["sessions", selectedSession?.id, "detail"],
    queryFn: () => apiFetch<SessionDetailResponse>(`/sessions/${selectedSession!.id}`),
    enabled: selectedSession != null,
  });

  const mutation = useMutation<{ session_id: number }, ApiResponseError, CreateSessionBody>({
    mutationFn: (body) =>
      apiFetch("/sessions", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: ({ session_id }) => {
      router.push(`/sessions/${session_id}`);
    },
    onError: (err) => {
      if (err.status === 409) {
        const body = err.body as { session_id?: number };
        if (body?.session_id) {
          router.push(`/sessions/${body.session_id}`);
        }
      }
    },
  });

  const sessions = data?.sessions ?? [];

  // Step 2: overload recommendations
  if (selectedSession) {
    if (isDetailLoading || !detailData) {
      return (
        <div className="flex flex-col gap-4">
          <button
            onClick={() => setSelectedSession(null)}
            className="flex items-center gap-1 text-xs w-fit"
            style={{ color: "var(--color-text-muted)" }}
          >
            <ChevronLeft size={14} />
            セッション選択に戻る
          </button>
          <div className="flex flex-col gap-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        </div>
      );
    }

    const recs = buildOverloadRecs(detailData.exercises);
    return (
      <OverloadScreen
        session={selectedSession}
        recs={recs}
        onConfirm={() => mutation.mutate({ copy_from_session_id: selectedSession.id })}
        onBack={() => {
          setSelectedSession(null);
          mutation.reset();
        }}
        isPending={mutation.isPending}
      />
    );
  }

  // Step 1: session list
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-lg font-bold">セッションを開始</h1>

      {/* Section 1: 過去のセッションをコピーして開始 */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center gap-1.5 mb-1">
          <Copy size={13} style={{ color: "var(--color-text-muted)" }} />
          <span className="text-xs font-semibold tracking-wide uppercase" style={{ color: "var(--color-text-muted)" }}>
            過去のセッションから開始
          </span>
        </div>

        {isLoading && (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-[64px] w-full" />
            ))}
          </div>
        )}

        {isError && (
          <ErrorRetry message={(error as Error).message} onRetry={() => refetch()} />
        )}

        {!isLoading && !isError && sessions.length === 0 && (
          <p className="text-sm py-4 text-center" style={{ color: "var(--color-text-muted)" }}>
            履歴がありません
          </p>
        )}

        {!isLoading && !isError && sessions.length > 0 && (
          <div className="flex flex-col gap-2">
            {sessions.map((s: SessionSummary) => (
              <button
                key={s.id}
                onClick={() => setSelectedSession(s)}
                className="flex items-center justify-between p-4 rounded-[var(--radius-card)] text-left w-full"
                style={{
                  background: "var(--color-surface)",
                  border: "1px solid var(--color-border)",
                }}
              >
                <div className="flex flex-col gap-0.5">
                  <span className="font-semibold text-sm">
                    {s.session_date}
                    <span className="ml-1.5 font-normal text-xs" style={{ color: "var(--color-text-muted)" }}>
                      ({s.day_of_week})
                    </span>
                  </span>
                  <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>
                    {s.exercise_count}種目 · {(s.total_exp ?? 0).toLocaleString()} EXP
                  </span>
                </div>
                <span
                  className="shrink-0 text-xs font-semibold px-3 py-1.5 rounded-lg"
                  style={{ background: "var(--color-primary)", color: "#fff" }}
                >
                  コピーして開始
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Section 2: 空白から開始 */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center gap-1.5 mb-1">
          <Plus size={13} style={{ color: "var(--color-text-muted)" }} />
          <span className="text-xs font-semibold tracking-wide uppercase" style={{ color: "var(--color-text-muted)" }}>
            新規作成
          </span>
        </div>
        <button
          disabled={mutation.isPending}
          onClick={() => mutation.mutate({})}
          className="flex items-center justify-between p-4 rounded-[var(--radius-card)] text-left w-full transition-opacity"
          style={{
            background: "var(--color-surface)",
            border: "1px solid var(--color-border)",
            opacity: mutation.isPending ? 0.5 : 1,
          }}
        >
          <div className="flex flex-col gap-0.5">
            <span className="font-semibold text-sm">空のセッション</span>
            <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>
              種目なしで開始して、自分で追加する
            </span>
          </div>
          <span
            className="shrink-0 text-xs font-semibold px-3 py-1.5 rounded-lg"
            style={{
              background: "var(--color-surface-high)",
              color: "var(--color-text)",
              border: "1px solid var(--color-border)",
            }}
          >
            開始
          </span>
        </button>
      </section>

      {mutation.isError && mutation.error.status !== 409 && (
        <p className="text-sm text-center" style={{ color: "var(--color-danger)" }}>
          {mutation.error.message}
        </p>
      )}
    </div>
  );
}
