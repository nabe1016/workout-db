"use client";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { BodyMetricsResponse } from "@/types/api";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorRetry } from "@/components/ui/ErrorRetry";
import { BodyWeightCard } from "@/components/home/BodyWeightCard";

export default function BodyMetricsPage() {
  const { data, isLoading, isError, error, refetch } = useQuery<BodyMetricsResponse>({
    queryKey: ["body-metrics"],
    queryFn: () => apiFetch<BodyMetricsResponse>("/body-metrics"),
  });

  if (isLoading) return <Skeleton className="h-48 w-full" />;
  if (isError) {
    return <ErrorRetry message={(error as Error).message} onRetry={() => refetch()} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-lg font-bold">体重記録</h1>
      <BodyWeightCard latest={data?.latest ?? null} trend={data?.trend ?? []} />
    </div>
  );
}
