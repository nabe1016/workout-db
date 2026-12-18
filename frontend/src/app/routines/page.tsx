"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { RoutinesResponse, RoutineSummary } from "@/types/api";
import Link from "next/link";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorRetry } from "@/components/ui/ErrorRetry";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

const schema = z.object({
  name: z.string().min(1, "名前を入力してください"),
  location: z.enum(["gym", "home"]),
  description: z.string().optional(),
});
type FormValues = z.infer<typeof schema>;

function CreateModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { location: "gym" },
  });

  const mutation = useMutation<unknown, Error, FormValues>({
    mutationFn: (data) =>
      apiFetch("/routines", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["routines"] });
      onClose();
    },
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
      style={{ background: "rgba(0,0,0,0.6)" }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-t-2xl sm:rounded-2xl p-6"
        style={{ background: "var(--color-surface)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold">新しいマイセット</h2>
          <button onClick={onClose} className="p-1 min-h-[44px] min-w-[44px] flex items-center justify-center">
            <X size={18} style={{ color: "var(--color-text-muted)" }} />
          </button>
        </div>

        <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="flex flex-col gap-3">
          <div>
            <label className="text-xs mb-1 block" style={{ color: "var(--color-text-muted)" }}>名前</label>
            <input
              {...register("name")}
              placeholder="例: DAY A"
              className="w-full px-3 py-2.5 rounded-lg min-h-[44px]"
              style={{
                background: "var(--color-surface-high)",
                color: "var(--color-text)",
                border: `1px solid ${errors.name ? "var(--color-danger)" : "var(--color-border)"}`,
                outline: "none",
              }}
            />
            {errors.name && (
              <p className="text-xs mt-1" style={{ color: "var(--color-danger)" }}>
                {errors.name.message}
              </p>
            )}
          </div>

          <div>
            <label className="text-xs mb-1 block" style={{ color: "var(--color-text-muted)" }}>場所</label>
            <select
              {...register("location")}
              className="w-full px-3 py-2.5 rounded-lg min-h-[44px]"
              style={{
                background: "var(--color-surface-high)",
                color: "var(--color-text)",
                border: "1px solid var(--color-border)",
              }}
            >
              <option value="gym">ジム</option>
              <option value="home">自宅</option>
            </select>
          </div>

          <div>
            <label className="text-xs mb-1 block" style={{ color: "var(--color-text-muted)" }}>メモ（任意）</label>
            <input
              {...register("description")}
              placeholder="任意のメモ"
              className="w-full px-3 py-2.5 rounded-lg min-h-[44px]"
              style={{
                background: "var(--color-surface-high)",
                color: "var(--color-text)",
                border: "1px solid var(--color-border)",
                outline: "none",
              }}
            />
          </div>

          {mutation.isError && (
            <p className="text-xs" style={{ color: "var(--color-danger)" }}>
              {mutation.error.message}
            </p>
          )}

          <div className="flex gap-3 mt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-lg text-sm min-h-[44px]"
              style={{ background: "var(--color-surface-high)", color: "var(--color-text-muted)" }}
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="flex-1 py-3 rounded-lg text-sm font-medium min-h-[44px]"
              style={{
                background: "var(--color-primary)",
                color: "#fff",
                opacity: mutation.isPending ? 0.7 : 1,
              }}
            >
              {mutation.isPending ? "作成中..." : "作成"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function RoutinesPage() {
  const [showCreate, setShowCreate] = useState(false);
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

  return (
    <>
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold">マイセット</h1>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm min-h-[44px]"
            style={{ background: "var(--color-primary)", color: "#fff" }}
          >
            <Plus size={16} />
            新しいマイセット
          </button>
        </div>

        {(data?.routines ?? []).length === 0 ? (
          <p className="text-sm py-8 text-center" style={{ color: "var(--color-text-muted)" }}>
            マイセットがありません
          </p>
        ) : (
          (data?.routines ?? []).map((r: RoutineSummary) => (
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
          ))
        )}
      </div>

      {showCreate && <CreateModal onClose={() => setShowCreate(false)} />}
    </>
  );
}
