"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { BodyMetricsResponse, WeightTrendItem } from "@/types/api";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorRetry } from "@/components/ui/ErrorRetry";
import { BodyWeightCard } from "@/components/home/BodyWeightCard";
import { Trash2 } from "lucide-react";
import { useState } from "react";

function WeightRow({
  item,
  onDelete,
}: {
  item: WeightTrendItem;
  onDelete: (date: string) => void;
}) {
  return (
    <div
      className="flex items-center justify-between px-4 py-3 rounded-lg min-h-[52px]"
      style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
    >
      <span className="text-sm">{item.logged_date}</span>
      <div className="flex items-center gap-3">
        <span className="font-bold">{item.weight_kg} kg</span>
        <button
          onClick={() => onDelete(item.logged_date)}
          className="p-1.5 rounded min-h-[36px] min-w-[36px] flex items-center justify-center"
          style={{ color: "var(--color-text-muted)" }}
          aria-label="削除"
        >
          <Trash2 size={15} />
        </button>
      </div>
    </div>
  );
}

export default function BodyMetricsPage() {
  const qc = useQueryClient();
  const [deletingDate, setDeletingDate] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery<BodyMetricsResponse>({
    queryKey: ["body-metrics"],
    queryFn: () => apiFetch<BodyMetricsResponse>("/body-metrics"),
  });

  const deleteMutation = useMutation<unknown, Error, string>({
    mutationFn: (date) => apiFetch(`/body-metrics/${date}`, { method: "DELETE" }),
    onMutate: (date) => setDeletingDate(date),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["body-metrics"] });
      qc.invalidateQueries({ queryKey: ["home"] });
    },
    onSettled: () => setDeletingDate(null),
  });

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (isError) {
    return <ErrorRetry message={(error as Error).message} onRetry={() => refetch()} />;
  }

  const trend = data?.trend ?? [];

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-lg font-bold">体重記録</h1>

      <BodyWeightCard latest={data?.latest ?? null} trend={trend} />

      {trend.length > 0 && (
        <div
          className="rounded-[var(--radius-card)] p-4"
          style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
        >
          <h2 className="text-sm font-semibold mb-3">記録一覧</h2>
          <div className="flex flex-col gap-2">
            {trend.map((item) => (
              <div
                key={item.logged_date}
                style={{ opacity: deletingDate === item.logged_date ? 0.4 : 1 }}
              >
                <WeightRow item={item} onDelete={(d) => deleteMutation.mutate(d)} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
