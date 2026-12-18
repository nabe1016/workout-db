"use client";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import type { ExpTrendItem } from "@/types/api";

interface Props {
  trend: ExpTrendItem[];
  todayDate: string;
  todayStatus: string;
}

export function ExpTrendCard({ trend, todayDate, todayStatus }: Props) {
  const isActive = ["in_progress", "completed"].includes(todayStatus);

  return (
    <div
      className="rounded-[var(--radius-card)] p-4"
      style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
    >
      <h3 className="text-sm font-semibold mb-3">EXP 推移（直近8回）</h3>
      {trend.length === 0 ? (
        <p className="text-sm text-center py-4" style={{ color: "var(--color-text-muted)" }}>
          データなし
        </p>
      ) : (
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={trend} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
            <XAxis
              dataKey="day_of_week"
              tick={{ fontSize: 11, fill: "var(--color-text-muted)" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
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
              labelStyle={{ color: "var(--color-text)" }}
              formatter={(v) => [Number(v).toLocaleString() + " EXP", ""]}
            />
            <Bar dataKey="total_exp" radius={[4, 4, 0, 0]}>
              {trend.map((item) => (
                <Cell
                  key={item.session_date}
                  fill={
                    item.session_date === todayDate && isActive
                      ? "var(--color-accent)"
                      : "var(--color-primary)"
                  }
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
