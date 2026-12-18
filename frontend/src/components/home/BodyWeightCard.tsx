"use client";
import { useState, useCallback } from "react";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { apiFetch } from "@/lib/api";
import type { WeightTrendItem } from "@/types/api";
import { Info } from "lucide-react";

interface Props {
  latest: { logged_date: string; weight_kg: number } | null;
  trend: WeightTrendItem[];
}

function daysSince(dateStr: string): number {
  // Asia/Tokyo 基準で経過日数を計算
  const tokyoNow = new Date(
    new Date().toLocaleString("sv-SE", { timeZone: "Asia/Tokyo" })
  );
  const target = new Date(dateStr);
  return Math.floor((tokyoNow.getTime() - target.getTime()) / 86400000);
}

export function BodyWeightCard({ latest, trend }: Props) {
  const [showModal, setShowModal] = useState(false);
  const [inputVal, setInputVal] = useState("");
  const queryClient = useQueryClient();
  const stale = latest ? daysSince(latest.logged_date) >= 30 : true;

  const mutation = useMutation({
    mutationFn: (weight_kg: number) =>
      apiFetch("/body-metrics", {
        method: "POST",
        body: JSON.stringify({ weight_kg }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["home"] });
      queryClient.invalidateQueries({ queryKey: ["body-metrics"] });
      setShowModal(false);
      setInputVal("");
    },
  });

  const handleSubmit = useCallback(() => {
    const v = parseFloat(inputVal);
    if (isNaN(v) || v <= 0) return;
    mutation.mutate(v);
  }, [inputVal, mutation]);

  const weights = trend.map((t) => t.weight_kg).filter(Boolean);
  const minW = weights.length ? Math.floor(Math.min(...weights) - 1) : 0;
  const maxW = weights.length ? Math.ceil(Math.max(...weights) + 1) : 100;

  return (
    <>
      <div
        className="rounded-[var(--radius-card)] p-4"
        style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
      >
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold">体重</h3>
          <button title="HealthKitとは別に手動で記録します" className="p-1">
            <Info size={14} style={{ color: "var(--color-text-muted)" }} />
          </button>
        </div>

        {stale ? (
          <div className="flex flex-col gap-2">
            <p className="text-xs" style={{ color: "var(--color-danger)" }}>
              {latest ? `${daysSince(latest.logged_date)}日間未更新` : "未記録"}
              （最終: {latest?.logged_date ?? "—"} / {latest?.weight_kg ?? "—"} kg）
            </p>
            <button
              onClick={() => setShowModal(true)}
              className="w-full py-2 rounded-lg text-sm font-medium min-h-[44px]"
              style={{ background: "var(--color-primary)", color: "#fff" }}
            >
              体重を記録する
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-baseline gap-1 mb-3">
              <span className="text-3xl font-bold">{latest?.weight_kg}</span>
              <span className="text-sm" style={{ color: "var(--color-text-muted)" }}>
                kg
              </span>
              <span className="ml-2 text-xs" style={{ color: "var(--color-text-muted)" }}>
                {latest?.logged_date}
              </span>
            </div>
            {trend.length > 1 && (
              <ResponsiveContainer width="100%" height={100}>
                <LineChart data={trend} margin={{ top: 4, right: 4, left: -28, bottom: 0 }}>
                  <XAxis dataKey="logged_date" hide />
                  <YAxis
                    domain={[minW, maxW]}
                    tick={{ fontSize: 10, fill: "var(--color-text-muted)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--color-surface-high)",
                      border: "none",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                    formatter={(v) => [`${Number(v)} kg`, "体重"]}
                  />
                  <Line
                    type="monotone"
                    dataKey="weight_kg"
                    stroke="var(--color-accent)"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
            <button
              onClick={() => setShowModal(true)}
              className="mt-2 w-full py-2 rounded-lg text-xs min-h-[44px]"
              style={{ background: "var(--color-surface-high)", color: "var(--color-text-muted)" }}
            >
              記録を更新する
            </button>
          </>
        )}
      </div>

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
          style={{ background: "rgba(0,0,0,0.6)" }}
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-t-2xl sm:rounded-2xl p-6"
            style={{ background: "var(--color-surface)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="font-semibold mb-4">体重を記録</h4>
            <input
              type="number"
              step="0.1"
              min="30"
              max="200"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder="例: 72.5"
              className="w-full px-4 py-3 rounded-lg text-lg mb-4"
              style={{
                background: "var(--color-surface-high)",
                color: "var(--color-text)",
                border: "1px solid var(--color-border)",
                outline: "none",
              }}
            />
            <div className="flex gap-3">
              <button
                onClick={() => setShowModal(false)}
                className="flex-1 py-3 rounded-lg min-h-[44px]"
                style={{
                  background: "var(--color-surface-high)",
                  color: "var(--color-text-muted)",
                }}
              >
                キャンセル
              </button>
              <button
                onClick={handleSubmit}
                disabled={mutation.isPending}
                className="flex-1 py-3 rounded-lg font-medium min-h-[44px]"
                style={{
                  background: "var(--color-primary)",
                  color: "#fff",
                  opacity: mutation.isPending ? 0.7 : 1,
                }}
              >
                {mutation.isPending ? "保存中..." : "記録する"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
