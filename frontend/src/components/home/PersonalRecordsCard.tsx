"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { PersonalRecord } from "@/types/api";

const BODY_PARTS = ["バランス", "上肢", "下肢", "体幹"] as const;
type Tab = (typeof BODY_PARTS)[number];

const PART_COLOR: Record<string, string> = {
  上肢: "var(--color-upper)",
  下肢: "var(--color-lower)",
  体幹: "var(--color-core)",
};

export function PersonalRecordsCard() {
  const [tab, setTab] = useState<Tab>("バランス");

  const { data } = useQuery<{ records: PersonalRecord[] }>({
    queryKey: ["prs", tab],
    queryFn: () => {
      const qs = tab === "バランス" ? "" : `?body_part=${encodeURIComponent(tab)}`;
      return apiFetch<{ records: PersonalRecord[] }>(`/exercises/prs${qs}`);
    },
    staleTime: 60_000,
  });

  const records = data?.records ?? [];
  const filtered = tab === "バランス" ? records.slice(0, 6) : records;

  return (
    <div
      className="rounded-[var(--radius-card)] p-4"
      style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
    >
      <h3 className="text-sm font-semibold mb-3">パーソナルレコード（1RM）</h3>

      <div
        className="flex gap-1 mb-3 p-1 rounded-lg"
        style={{ background: "var(--color-surface-high)" }}
      >
        {BODY_PARTS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className="flex-1 text-xs py-1.5 rounded-md min-h-[36px] transition-colors"
            style={{
              background: tab === t ? "var(--color-primary)" : "transparent",
              color: tab === t ? "#fff" : "var(--color-text-muted)",
            }}
          >
            {t}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="text-sm text-center py-3" style={{ color: "var(--color-text-muted)" }}>
          データなし
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {filtered.map((r) => (
            <div
              key={r.exercise_name}
              className="flex items-center justify-between p-2 rounded-lg"
              style={{ background: "var(--color-surface-high)" }}
            >
              <div className="flex items-center gap-2">
                {r.body_part && (
                  <span
                    className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                    style={{
                      background: PART_COLOR[r.body_part] ?? "var(--color-text-muted)",
                    }}
                  />
                )}
                <span className="text-sm">{r.exercise_name}</span>
              </div>
              <span
                className="font-bold text-sm"
                style={{ color: PART_COLOR[r.body_part ?? ""] ?? "var(--color-primary)" }}
              >
                {r.best_1rm} kg
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
