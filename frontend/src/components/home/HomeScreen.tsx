"use client";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { HomeResponse } from "@/types/api";
import { TodayHeroCard } from "./TodayHeroCard";
import { ExpTrendCard } from "./ExpTrendCard";
import { RecentSessionsCard } from "./RecentSessionsCard";
import { PersonalRecordsCard } from "./PersonalRecordsCard";
import { BodyWeightCard } from "./BodyWeightCard";
import { CoachTipCard } from "./CoachTipCard";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorRetry } from "@/components/ui/ErrorRetry";

export function HomeScreen() {
  const { data, isLoading, isError, error, refetch } = useQuery<HomeResponse>({
    queryKey: ["home"],
    queryFn: () => apiFetch<HomeResponse>("/home"),
  });

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }
  if (isError) {
    return (
      <ErrorRetry message={(error as Error).message} onRetry={() => refetch()} />
    );
  }
  if (!data) return null;

  return (
    <div className="flex flex-col gap-4">
      <TodayHeroCard today={data.today} stats={data.stats} />
      <BodyWeightCard latest={data.latest_weight} trend={data.weight_trend} />
      <ExpTrendCard
        trend={data.exp_trend}
        todayDate={data.today.date}
        todayStatus={data.today.status}
      />
      <RecentSessionsCard sessions={data.stats.recent_sessions ?? []} />
      <PersonalRecordsCard records={data.personal_records} />
      <CoachTipCard />
    </div>
  );
}
