"use client";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { ExerciseMaster, ExercisesResponse } from "@/types/api";
import Link from "next/link";
import { useState } from "react";
import { Search } from "lucide-react";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorRetry } from "@/components/ui/ErrorRetry";

const PARTS = ["すべて", "上肢", "下肢", "体幹"] as const;
type Part = (typeof PARTS)[number];

export function ExercisesScreen() {
  const [query, setQuery] = useState("");
  const [part, setPart] = useState<Part>("すべて");

  const { data, isLoading, isError, error, refetch } = useQuery<ExercisesResponse>({
    queryKey: ["exercises"],
    queryFn: () => apiFetch<ExercisesResponse>("/exercises"),
  });

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }
  if (isError) {
    return <ErrorRetry message={(error as Error).message} onRetry={() => refetch()} />;
  }

  const all: ExerciseMaster[] = data?.exercises ?? [];
  const filtered = all.filter(
    (e) =>
      (part === "すべて" || e.body_part === part) &&
      (query === "" || e.name.includes(query))
  );

  return (
    <div className="flex flex-col gap-3">
      <h1 className="text-lg font-bold">種目一覧</h1>

      <div className="relative">
        <Search
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2"
          style={{ color: "var(--color-text-muted)" }}
        />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="種目名で検索"
          className="w-full pl-9 pr-4 py-2.5 rounded-lg min-h-[44px]"
          style={{
            background: "var(--color-surface)",
            border: "1px solid var(--color-border)",
            color: "var(--color-text)",
            outline: "none",
          }}
        />
      </div>

      <div className="flex gap-2 flex-wrap">
        {PARTS.map((p) => (
          <button
            key={p}
            onClick={() => setPart(p)}
            className="px-3 py-1.5 rounded-full text-xs min-h-[36px]"
            style={{
              background: part === p ? "var(--color-primary)" : "var(--color-surface)",
              color: part === p ? "#fff" : "var(--color-text-muted)",
              border: "1px solid var(--color-border)",
            }}
          >
            {p}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        {filtered.map((e) => (
          <Link
            key={e.id}
            href={`/exercises/${e.id}`}
            className="flex items-center justify-between p-4 rounded-[var(--radius-card)] min-h-[56px]"
            style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
          >
            <div>
              <span className="font-medium">{e.name}</span>
              <span className="ml-2 text-xs" style={{ color: "var(--color-text-muted)" }}>
                {e.body_part}
              </span>
            </div>
            {e.one_rep_max != null && (
              <span className="text-sm font-bold" style={{ color: "var(--color-primary-text)" }}>
                1RM {e.one_rep_max}kg
              </span>
            )}
          </Link>
        ))}
      </div>
    </div>
  );
}
