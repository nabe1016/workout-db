"use client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import type { RoutinesResponse, RoutineSummary } from "@/types/api";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorRetry } from "@/components/ui/ErrorRetry";
import { MapPin } from "lucide-react";

export default function NewSessionPage() {
  const router = useRouter();

  const { data, isLoading, isError, error, refetch } = useQuery<RoutinesResponse>({
    queryKey: ["routines"],
    queryFn: () => apiFetch<RoutinesResponse>("/routines"),
  });

  const mutation = useMutation<{ session_id: number }, Error, { routine_id: number }>({
    mutationFn: ({ routine_id }) =>
      apiFetch("/sessions", {
        method: "POST",
        body: JSON.stringify({ routine_id }),
      }),
    onSuccess: ({ session_id }) => {
      router.push(`/sessions/${session_id}`);
    },
  });

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-8 w-48" />
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }
  if (isError) {
    return <ErrorRetry message={(error as Error).message} onRetry={() => refetch()} />;
  }

  const routines = data?.routines ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-lg font-bold">セッションを開始</h1>
        <p className="text-sm mt-1" style={{ color: "var(--color-text-muted)" }}>
          使用するルーティンを選んでください
        </p>
      </div>

      {routines.length === 0 ? (
        <p className="text-sm py-8 text-center" style={{ color: "var(--color-text-muted)" }}>
          ルーティンが登録されていません
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {routines.map((r: RoutineSummary) => (
            <button
              key={r.id}
              disabled={mutation.isPending}
              onClick={() => mutation.mutate({ routine_id: r.id })}
              className="flex items-center justify-between p-4 rounded-[var(--radius-card)] text-left min-h-[64px] transition-opacity"
              style={{
                background: "var(--color-surface)",
                border: "1px solid var(--color-border)",
                opacity: mutation.isPending ? 0.6 : 1,
              }}
            >
              <div>
                <div className="font-medium">{r.name}</div>
                <div className="flex items-center gap-1 mt-0.5">
                  <MapPin size={11} style={{ color: "var(--color-text-muted)" }} />
                  <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>
                    {r.location} · {r.exercise_count}種目
                  </span>
                </div>
              </div>
              <span
                className="text-sm font-medium px-3 py-1.5 rounded-lg"
                style={{ background: "var(--color-primary)", color: "#fff" }}
              >
                開始
              </span>
            </button>
          ))}
        </div>
      )}

      {mutation.isError && (
        <p className="text-sm text-center" style={{ color: "var(--color-danger)" }}>
          {mutation.error.message}
        </p>
      )}
    </div>
  );
}
