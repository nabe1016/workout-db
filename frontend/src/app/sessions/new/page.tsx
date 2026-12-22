"use client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { apiFetch, ApiResponseError } from "@/lib/api";
import type { SessionsResponse, SessionSummary } from "@/types/api";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorRetry } from "@/components/ui/ErrorRetry";
import { Copy, Plus } from "lucide-react";

type CreateSessionBody = { copy_from_session_id: number } | Record<string, never>;

export default function NewSessionPage() {
  const router = useRouter();

  const { data, isLoading, isError, error, refetch } = useQuery<SessionsResponse>({
    queryKey: ["sessions", "recent"],
    queryFn: () => apiFetch<SessionsResponse>("/sessions?limit=8"),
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
                disabled={mutation.isPending}
                onClick={() => mutation.mutate({ copy_from_session_id: s.id })}
                className="flex items-center justify-between p-4 rounded-[var(--radius-card)] text-left w-full transition-opacity"
                style={{
                  background: "var(--color-surface)",
                  border: "1px solid var(--color-border)",
                  opacity: mutation.isPending ? 0.5 : 1,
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
