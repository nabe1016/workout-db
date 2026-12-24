"use client";
import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useParams } from "next/navigation";
import { apiFetch } from "@/lib/api";
import type { CategoryExp, SessionAnalytics } from "@/types/api";
import { Dumbbell, Zap, Scale, Brain, TrendingUp, TrendingDown, Minus, Calendar, ChevronRight } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, Cell, ReferenceLine, CartesianGrid, Customized,
} from "recharts";

interface AdviceItem {
  icon: string;
  cat: string;
  title: string;
  body: string;
}

interface FinishResult {
  session: { id: number; session_date: string; total_exp: number };
  total_exp: number;
  category_exp: CategoryExp;
  intensity: string;
  advice: AdviceItem[];
  overload_tips: unknown[];
}

const CAT_ICONS: Record<string, typeof Dumbbell> = {
  リカバリー: Zap,
  栄養: Scale,
  睡眠: Brain,
};

const BODY_PART_COLOR: Record<string, string> = {
  上肢: "var(--color-upper)",
  下肢: "var(--color-lower)",
  体幹: "var(--color-core)",
};

function SectionHeader({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-sm font-bold px-1" style={{ color: "var(--color-text)" }}>
      {children}
    </h2>
  );
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-[var(--radius-card)] p-4 ${className}`}
      style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
    >
      {children}
    </div>
  );
}

// Rest duration annotation layer rendered via Recharts Customized
function RestAnnotationLayer({
  xAxisMap,
  offset,
  restAnnotations,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  xAxisMap?: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  offset?: any;
  restAnnotations: { dateA: string; dateB: string; restHours: number }[];
}) {
  if (!xAxisMap || !offset) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const xAxis = Object.values(xAxisMap)[0] as any;
  if (!xAxis?.scale?.bandwidth) return null;

  const bw: number = xAxis.scale.bandwidth();
  const halfBar = 5; // half of barSize=10
  const annotY: number = offset.top + 14;

  return (
    <g>
      {restAnnotations.map((ann) => {
        const xA: number | undefined = xAxis.scale(ann.dateA);
        const xB: number | undefined = xAxis.scale(ann.dateB);
        if (xA === undefined || xB === undefined) return null;

        const lineX1 = xA + bw / 2 + halfBar + 2;
        const lineX2 = xB + bw / 2 - halfBar - 2;
        const lineMid = (lineX1 + lineX2) / 2;
        const gapPx = lineX2 - lineX1;

        const restDays = ann.restHours / 24;
        const label = restDays >= 3 ? `${restDays}日` : `${ann.restHours}h`;
        const pillW = Math.max(label.length * 6 + 10, 24);

        if (gapPx < pillW + 6) {
          // Gap too narrow — just show pill, no arrows
          return (
            <g key={`${ann.dateA}-${ann.dateB}`}>
              <rect
                x={lineMid - pillW / 2} y={annotY - 8}
                width={pillW} height={15} rx={4}
                fill="var(--color-surface)" stroke="var(--color-border)" strokeWidth={0.8}
              />
              <text x={lineMid} y={annotY + 3} textAnchor="middle" fontSize={8}
                fill="var(--color-text-muted)" fontFamily="sans-serif">{label}</text>
            </g>
          );
        }

        return (
          <g key={`${ann.dateA}-${ann.dateB}`}>
            {/* Horizontal line */}
            <line x1={lineX1} x2={lineX2} y1={annotY} y2={annotY}
              stroke="var(--color-text-muted)" strokeWidth={0.8} strokeOpacity={0.5} />
            {/* Left arrowhead */}
            <polyline
              points={`${lineX1 + 5},${annotY - 3} ${lineX1},${annotY} ${lineX1 + 5},${annotY + 3}`}
              fill="none" stroke="var(--color-text-muted)" strokeWidth={0.8} strokeOpacity={0.5}
            />
            {/* Right arrowhead */}
            <polyline
              points={`${lineX2 - 5},${annotY - 3} ${lineX2},${annotY} ${lineX2 - 5},${annotY + 3}`}
              fill="none" stroke="var(--color-text-muted)" strokeWidth={0.8} strokeOpacity={0.5}
            />
            {/* Label pill (over the line) */}
            <rect
              x={lineMid - pillW / 2} y={annotY - 8}
              width={pillW} height={15} rx={4}
              fill="var(--color-surface)" stroke="var(--color-border)" strokeWidth={0.8}
            />
            <text x={lineMid} y={annotY + 3} textAnchor="middle" fontSize={8}
              fill="var(--color-text-muted)" fontFamily="sans-serif">{label}</text>
          </g>
        );
      })}
    </g>
  );
}

// EXP history bar chart — full 30-day view, horizontally scrollable
function ExpHistoryChart({
  data,
  currentSessionDate,
}: {
  data: { date: string; exp: number; is_training: boolean }[];
  currentSessionDate: string;
}) {
  const shortDate = currentSessionDate
    ? (() => {
        const d = new Date(currentSessionDate);
        return `${d.getMonth() + 1}/${d.getDate()}`;
      })()
    : "";

  // Consecutive training session pairs → rest duration annotations
  const restAnnotations = (() => {
    const trainingIdx = data.reduce<number[]>((acc, d, i) => {
      if (d.is_training) acc.push(i);
      return acc;
    }, []);
    const result: { dateA: string; dateB: string; restHours: number }[] = [];
    for (let k = 0; k < trainingIdx.length - 1; k++) {
      const idxA = trainingIdx[k];
      const idxB = trainingIdx[k + 1];
      const restDays = idxB - idxA - 1;
      if (restDays < 1) continue; // back-to-back, no rest
      result.push({ dateA: data[idxA].date, dateB: data[idxB].date, restHours: restDays * 24 });
    }
    return result;
  })();

  // Show only every 3rd label to avoid crowding
  const tickFormatter = (_: string, index: number) =>
    index % 3 === 0 ? data[index]?.date ?? "" : "";

  // Week boundary indices (every 7 days) for reference lines
  const weekBoundaries = data
    .map((d, i) => ({ ...d, i }))
    .filter((_, i) => i > 0 && i % 7 === 0)
    .map((d) => d.date);

  const BAR_WIDTH = 22;
  const chartWidth = Math.max(data.length * BAR_WIDTH + 50, 320);

  return (
    <Card className="overflow-hidden">
      <div className="text-xs font-semibold mb-1" style={{ color: "var(--color-text-muted)" }}>
        EXP 履歴（過去30日）
      </div>
      <div className="text-[10px] mb-2" style={{ color: "var(--color-text-muted)" }}>
        左右にスライドして確認 · 縦線 = 週の区切り
      </div>
      {/* Scrollable container — scroll to right edge (most recent) on mount */}
      <div
        ref={(el) => { if (el) el.scrollLeft = el.scrollWidth; }}
        className="overflow-x-auto -mx-4 px-4"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        <div style={{ width: chartWidth }}>
          <BarChart
            width={chartWidth}
            height={155}
            data={data}
            margin={{ top: 26, right: 8, left: -24, bottom: 0 }}
            barSize={10}
            barGap={4}
          >
            {/* Subtle horizontal grid only */}
            <CartesianGrid
              vertical={false}
              stroke="var(--color-border)"
              strokeOpacity={0.5}
              strokeDasharray="2 4"
            />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 9, fill: "var(--color-text-muted)" }}
              axisLine={{ stroke: "var(--color-border)", strokeOpacity: 0.6 }}
              tickLine={false}
              tickFormatter={tickFormatter}
              interval={0}
            />
            <YAxis
              tick={{ fontSize: 9, fill: "var(--color-text-muted)" }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v))}
              width={32}
            />
            <Tooltip
              contentStyle={{
                background: "var(--color-surface-high)",
                border: "1px solid var(--color-border)",
                borderRadius: "8px",
                fontSize: 12,
                color: "var(--color-text)",
              }}
              formatter={(v) =>
                Number(v) === 0
                  ? ["休養日", ""]
                  : [Number(v).toLocaleString() + " EXP", ""]
              }
              labelStyle={{ color: "var(--color-text-muted)", marginBottom: 2 }}
            />
            {/* Week boundary vertical lines */}
            {weekBoundaries.map((date) => (
              <ReferenceLine
                key={date}
                x={date}
                stroke="var(--color-border)"
                strokeWidth={1.5}
                strokeDasharray="3 2"
                strokeOpacity={0.8}
              />
            ))}
            <Bar dataKey="exp" radius={[3, 3, 0, 0]}>
              {data.map((entry) => {
                const isCurrent = entry.date === shortDate;
                const isTraining = entry.is_training;
                return (
                  <Cell
                    key={entry.date}
                    fill={
                      isCurrent
                        ? "var(--color-primary)"
                        : isTraining
                        ? "var(--color-accent)"
                        : "var(--color-surface-high)"
                    }
                    opacity={isTraining || isCurrent ? 1 : 0.35}
                  />
                );
              })}
            </Bar>
            {/* Rest duration annotations between consecutive training sessions */}
            <Customized
              component={(props: Record<string, unknown>) => (
                <RestAnnotationLayer
                  xAxisMap={props.xAxisMap}
                  offset={props.offset}
                  restAnnotations={restAnnotations}
                />
              )}
            />
          </BarChart>
        </div>
      </div>
      {/* Legend */}
      <div className="flex gap-4 mt-2 justify-end">
        <div className="flex items-center gap-1">
          <div className="w-2.5 h-2.5 rounded-sm" style={{ background: "var(--color-primary)" }} />
          <span className="text-[10px]" style={{ color: "var(--color-text-muted)" }}>今回</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2.5 h-2.5 rounded-sm" style={{ background: "var(--color-accent)" }} />
          <span className="text-[10px]" style={{ color: "var(--color-text-muted)" }}>トレーニング日</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2.5 h-2.5 rounded-sm opacity-40" style={{ background: "var(--color-surface-high)" }} />
          <span className="text-[10px]" style={{ color: "var(--color-text-muted)" }}>休養日</span>
        </div>
      </div>
    </Card>
  );
}

// Muscle group stimulation bars
function MuscleStimulationCard({ muscleList }: { muscleList: { name: string; exp: number; pct: number; body_part: string }[] }) {
  if (!muscleList.length) return null;
  const max = muscleList[0].exp;
  return (
    <Card>
      <div className="text-xs font-semibold mb-3" style={{ color: "var(--color-text-muted)" }}>筋肉部位別 刺激量</div>
      <div className="flex flex-col gap-2.5">
        {muscleList.map((m) => (
          <div key={m.name}>
            <div className="flex justify-between items-center mb-1">
              <span className="text-xs font-medium" style={{ color: BODY_PART_COLOR[m.body_part] ?? "var(--color-text)" }}>
                {m.name}
              </span>
              <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>
                {m.exp.toLocaleString()} EXP
              </span>
            </div>
            <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--color-surface-high)" }}>
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${max > 0 ? (m.exp / max) * 100 : 0}%`,
                  background: BODY_PART_COLOR[m.body_part] ?? "var(--color-primary)",
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

// Delta badge for weight / reps
function DeltaBadge({ delta, unit }: { delta: number | null; unit: string }) {
  if (delta === null) return null;
  if (delta === 0) return (
    <span className="flex items-center gap-0.5 text-[10px]" style={{ color: "var(--color-text-muted)" }}>
      <Minus size={11} />{unit}
    </span>
  );
  const up = delta > 0;
  return (
    <span
      className="flex items-center gap-0.5 text-[10px] font-bold"
      style={{ color: up ? "var(--color-accent)" : "var(--color-danger)" }}
    >
      {up ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
      {up ? "+" : ""}{unit === "%" ? `${delta}%` : `${delta > 0 ? "+" : ""}${delta}${unit}`}
    </span>
  );
}

// Sets badge — decrease = "セーブ", same/increase = normal
function SetsBadge({ done, prev }: { done: number; prev: number | null }) {
  if (prev === null) return null;
  const delta = done - prev;
  if (delta < 0) {
    return (
      <span
        className="text-[10px] px-1.5 py-0.5 rounded-full font-medium"
        style={{
          background: "color-mix(in srgb, var(--color-text-muted) 15%, transparent)",
          color: "var(--color-text-muted)",
        }}
      >
        セーブ
      </span>
    );
  }
  if (delta > 0) {
    return (
      <span
        className="text-[10px] px-1.5 py-0.5 rounded-full font-medium"
        style={{
          background: "color-mix(in srgb, var(--color-accent) 15%, transparent)",
          color: "var(--color-accent)",
        }}
      >
        +{delta}set
      </span>
    );
  }
  return null;
}

// Exercise growth cards
function ExerciseGrowthCard({ items }: { items: SessionAnalytics["exercise_growth"] }) {
  if (!items.length) return null;
  return (
    <Card>
      <div className="text-xs font-semibold mb-3" style={{ color: "var(--color-text-muted)" }}>種目別 実績</div>
      <div className="flex flex-col divide-y" style={{ borderColor: "var(--color-border)" }}>
        {items.map((ex, i) => (
          <div key={i} className="py-3 first:pt-0 last:pb-0">
            {/* Header row */}
            <div className="flex items-center gap-1.5 mb-2">
              <span
                className="text-[10px] px-1.5 py-0.5 rounded-full font-medium shrink-0"
                style={{
                  background: `color-mix(in srgb, ${BODY_PART_COLOR[ex.body_part] ?? "var(--color-primary)"} 15%, transparent)`,
                  color: BODY_PART_COLOR[ex.body_part] ?? "var(--color-primary)",
                }}
              >
                {ex.body_part}
              </span>
              <span className="text-sm font-semibold truncate flex-1">{ex.name}</span>
              <span className="text-[10px] font-semibold shrink-0" style={{ color: "var(--color-accent)" }}>
                {ex.exp_earned.toLocaleString()} EXP
              </span>
            </div>

            {/* Metrics grid: weight (if any) | reps | sets */}
            <div className={`grid gap-1 text-center ${ex.current_weight != null ? "grid-cols-3" : "grid-cols-2"}`}>
              {/* Weight */}
              {ex.current_weight != null && (
                <div className="rounded-lg py-1.5 px-1" style={{ background: "var(--color-surface-high)" }}>
                  <div className="text-xs font-bold">{ex.current_weight}<span className="text-[10px] font-normal ml-0.5">kg</span></div>
                  <div className="text-[10px] mt-0.5 flex justify-center">
                    <DeltaBadge delta={ex.delta_weight} unit="%" />
                  </div>
                  <div className="text-[9px] mt-0.5" style={{ color: "var(--color-text-muted)" }}>
                    {ex.prev_weight != null ? `前回 ${ex.prev_weight}kg` : "初回"}
                  </div>
                </div>
              )}

              {/* Reps */}
              <div className="rounded-lg py-1.5 px-1" style={{ background: "var(--color-surface-high)" }}>
                <div className="text-xs font-bold">{ex.current_reps}<span className="text-[10px] font-normal ml-0.5">rep</span></div>
                <div className="text-[10px] mt-0.5 flex justify-center">
                  <DeltaBadge delta={ex.delta_reps} unit="rep" />
                </div>
                <div className="text-[9px] mt-0.5" style={{ color: "var(--color-text-muted)" }}>
                  {ex.prev_reps != null ? `前回 ${ex.prev_reps}rep` : "初回"}
                </div>
              </div>

              {/* Sets */}
              <div className="rounded-lg py-1.5 px-1" style={{ background: "var(--color-surface-high)" }}>
                <div className="text-xs font-bold">{ex.done_sets}<span className="text-[10px] font-normal ml-0.5">set</span></div>
                <div className="text-[10px] mt-0.5 flex justify-center">
                  <SetsBadge done={ex.done_sets} prev={ex.prev_sets} />
                </div>
                <div className="text-[9px] mt-0.5" style={{ color: "var(--color-text-muted)" }}>
                  {ex.prev_sets != null ? `前回 ${ex.prev_sets}set` : "初回"}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

// Weekly stats overview
function WeeklyStatsCard({ weekly, volume }: { weekly: SessionAnalytics["weekly_stats"]; volume: SessionAnalytics["volume"] }) {
  const catTotal = Object.values(weekly.cat_exp).reduce((a, b) => a + b, 0) || 1;
  const cats: { key: keyof CategoryExp; label: string }[] = [
    { key: "上肢", label: "上肢" },
    { key: "下肢", label: "下肢" },
    { key: "体幹", label: "体幹" },
  ];
  return (
    <Card>
      <div className="text-xs font-semibold mb-3" style={{ color: "var(--color-text-muted)" }}>今週のトレーニング（過去7日）</div>
      <div className="flex gap-4 mb-3">
        <div className="text-center">
          <div className="text-2xl font-bold" style={{ color: "var(--color-accent)" }}>{weekly.sessions_count}</div>
          <div className="text-[10px]" style={{ color: "var(--color-text-muted)" }}>回</div>
        </div>
        <div className="text-center">
          <div className="text-2xl font-bold" style={{ color: "var(--color-text)" }}>{weekly.total_exp.toLocaleString()}</div>
          <div className="text-[10px]" style={{ color: "var(--color-text-muted)" }}>EXP</div>
        </div>
        <div className="text-center">
          <div className="text-sm font-bold pt-1" style={{ color: "var(--color-text)" }}>{volume.purpose}</div>
          <div className="text-[10px]" style={{ color: "var(--color-text-muted)" }}>目的</div>
        </div>
      </div>
      {/* Stacked category bar */}
      <div className="h-3 rounded-full overflow-hidden flex gap-0.5">
        {cats.map(({ key, label }) => {
          const pct = (weekly.cat_exp[key] / catTotal) * 100;
          if (pct < 1) return null;
          return (
            <div
              key={label}
              style={{ width: `${pct}%`, background: BODY_PART_COLOR[key] }}
              title={`${label}: ${weekly.cat_exp[key].toLocaleString()} EXP`}
            />
          );
        })}
      </div>
      <div className="flex gap-3 mt-2">
        {cats.map(({ key, label }) => (
          <div key={label} className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full" style={{ background: BODY_PART_COLOR[key] }} />
            <span className="text-[10px]" style={{ color: "var(--color-text-muted)" }}>{label} {weekly.cat_exp[key].toLocaleString()}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

// Next training recommendation
function NextTrainingCard({ analytics }: { analytics: SessionAnalytics }) {
  const { next_training_label, rest_hours, recommended_muscles, recommended_exercises } = analytics;
  return (
    <Card>
      <div className="text-xs font-semibold mb-3" style={{ color: "var(--color-text-muted)" }}>次回トレーニング</div>
      {/* Date recommendation */}
      <div
        className="rounded-xl p-3 mb-3 flex items-center gap-3"
        style={{
          background: `color-mix(in srgb, var(--color-primary) 10%, var(--color-surface-high))`,
          border: `1px solid color-mix(in srgb, var(--color-primary) 30%, var(--color-border))`,
        }}
      >
        <Calendar size={20} style={{ color: "var(--color-primary)" }} />
        <div>
          <div className="text-xs" style={{ color: "var(--color-text-muted)" }}>
            おすすめ（約{rest_hours}時間後）
          </div>
          <div className="font-bold text-sm" style={{ color: "var(--color-text)" }}>
            {next_training_label}
          </div>
        </div>
      </div>

      {/* Recommended muscles */}
      {recommended_muscles.length > 0 && (
        <div className="mb-3">
          <div className="text-[11px] font-semibold mb-1.5" style={{ color: "var(--color-text-muted)" }}>
            次回入れたい部位
          </div>
          <div className="flex gap-2 flex-wrap">
            {recommended_muscles.map((m) => (
              <span
                key={m}
                className="px-2.5 py-1 rounded-full text-xs font-medium"
                style={{
                  background: `color-mix(in srgb, ${BODY_PART_COLOR[m] ?? "var(--color-primary)"} 15%, transparent)`,
                  color: BODY_PART_COLOR[m] ?? "var(--color-primary)",
                }}
              >
                {m}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Recommended exercises */}
      {recommended_exercises.length > 0 && (
        <div>
          <div className="text-[11px] font-semibold mb-1.5" style={{ color: "var(--color-text-muted)" }}>
            おすすめ種目
          </div>
          <div className="flex flex-col gap-1.5">
            {recommended_exercises.map((ex, i) => (
              <div
                key={i}
                className="flex items-center gap-2 px-2 py-1.5 rounded-lg"
                style={{ background: "var(--color-surface-high)" }}
              >
                <span
                  className="text-[10px] font-medium px-1.5 py-0.5 rounded-full shrink-0"
                  style={{
                    background: `color-mix(in srgb, ${BODY_PART_COLOR[ex.muscle_group] ?? "var(--color-primary)"} 15%, transparent)`,
                    color: BODY_PART_COLOR[ex.muscle_group] ?? "var(--color-primary)",
                  }}
                >
                  {ex.muscle_group}
                </span>
                <span className="text-xs font-medium flex-1">{ex.name}</span>
                {ex.primary_muscle && (
                  <span className="text-[10px] shrink-0" style={{ color: "var(--color-text-muted)" }}>
                    {ex.primary_muscle}
                  </span>
                )}
                <ChevronRight size={12} style={{ color: "var(--color-text-muted)" }} />
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

export default function SessionFinishPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const [result, setResult] = useState<FinishResult | null>(null);
  const [showAllAdvice, setShowAllAdvice] = useState(false);

  const mutation = useMutation<FinishResult, Error, void>({
    mutationFn: () =>
      apiFetch<FinishResult>(`/sessions/${id}/finish`, {
        method: "POST",
        body: JSON.stringify({}),
      }),
    onSuccess: (data) => {
      setResult(data);
      qc.invalidateQueries({ queryKey: ["session", Number(id)] });
      qc.invalidateQueries({ queryKey: ["home"] });
      qc.invalidateQueries({ queryKey: ["sessions"] });
    },
  });

  const { data: analytics } = useQuery<SessionAnalytics>({
    queryKey: ["session-analytics", id],
    queryFn: () => apiFetch<SessionAnalytics>(`/sessions/${id}/analytics`),
    enabled: !!result,
    staleTime: 30_000,
  });

  useEffect(() => {
    if (!result && !mutation.isPending && !mutation.isError) {
      mutation.mutate();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (mutation.isPending || (!result && !mutation.isError)) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20">
        <div
          className="w-12 h-12 rounded-full border-4 border-t-transparent animate-spin"
          style={{ borderColor: "var(--color-primary)", borderTopColor: "transparent" }}
        />
        <p style={{ color: "var(--color-text-muted)" }}>集計中...</p>
      </div>
    );
  }

  if (mutation.isError || !result) {
    return (
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <p style={{ color: "var(--color-danger)" }}>{mutation.error?.message ?? "エラーが発生しました"}</p>
        <button
          onClick={() => mutation.mutate()}
          className="px-4 py-2 rounded-lg min-h-[44px]"
          style={{ background: "var(--color-surface-high)", color: "var(--color-text)" }}
        >
          再試行
        </button>
      </div>
    );
  }

  const { total_exp, category_exp, advice } = result;
  const visibleAdvice = showAllAdvice ? advice : advice.slice(0, 2);

  return (
    <div className="flex flex-col gap-4 pb-6">
      {/* EXP サマリー */}
      <div
        className="rounded-[var(--radius-card)] p-6 text-center"
        style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
      >
        <div className="text-xs mb-2" style={{ color: "var(--color-text-muted)" }}>
          セッション完了
        </div>
        <div className="text-5xl font-bold mb-1" style={{ color: "var(--color-accent)" }}>
          {total_exp.toLocaleString()}
        </div>
        <div className="text-sm mb-4" style={{ color: "var(--color-text-muted)" }}>
          EXP 獲得
        </div>
        {(() => {
          const catSum = category_exp.上肢 + category_exp.下肢 + category_exp.体幹;
          const other = total_exp - catSum;
          return (
            <div className="flex justify-center gap-4 text-sm flex-wrap">
              <div>
                <span style={{ color: "var(--color-upper)" }}>上肢</span>
                <span className="ml-1 font-bold">{category_exp.上肢.toLocaleString()}</span>
              </div>
              <div>
                <span style={{ color: "var(--color-lower)" }}>下肢</span>
                <span className="ml-1 font-bold">{category_exp.下肢.toLocaleString()}</span>
              </div>
              <div>
                <span style={{ color: "var(--color-core)" }}>体幹</span>
                <span className="ml-1 font-bold">{category_exp.体幹.toLocaleString()}</span>
              </div>
              {other > 0 && (
                <div>
                  <span style={{ color: "var(--color-text-muted)" }}>その他</span>
                  <span className="ml-1 font-bold" style={{ color: "var(--color-text-muted)" }}>{other.toLocaleString()}</span>
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {/* Analytics sections — shown after analytics loads */}
      {analytics && (
        <>
          <SectionHeader>成長レポート</SectionHeader>

          {/* EXP history chart */}
          {analytics.exp_history.length > 1 && (
            <ExpHistoryChart
              data={analytics.exp_history}
              currentSessionDate={result.session.session_date}
            />
          )}

          {/* Muscle stimulation */}
          {analytics.volume.muscle_exp_list.length > 0 && (
            <MuscleStimulationCard muscleList={analytics.volume.muscle_exp_list} />
          )}

          {/* Exercise growth */}
          {analytics.exercise_growth.length > 0 && (
            <ExerciseGrowthCard items={analytics.exercise_growth} />
          )}

          {/* Weekly stats */}
          <WeeklyStatsCard weekly={analytics.weekly_stats} volume={analytics.volume} />

          <SectionHeader>次回トレーニング</SectionHeader>
          <NextTrainingCard analytics={analytics} />
        </>
      )}

      {/* アドバイス */}
      <SectionHeader>アドバイス</SectionHeader>
      {visibleAdvice.map((item, i) => {
        const Icon = CAT_ICONS[item.cat] ?? Dumbbell;
        return (
          <div
            key={i}
            className="rounded-[var(--radius-card)] p-4 flex gap-3"
            style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
          >
            <div className="text-xl shrink-0">{item.icon}</div>
            <div>
              <div className="text-xs mb-0.5" style={{ color: "var(--color-text-muted)" }}>
                {item.cat}
              </div>
              <div className="font-semibold text-sm mb-1">{item.title}</div>
              <p className="text-xs leading-relaxed" style={{ color: "var(--color-text-muted)" }}>
                {item.body}
              </p>
            </div>
          </div>
        );
      })}
      {advice.length > 2 && (
        <button
          onClick={() => setShowAllAdvice((p) => !p)}
          className="text-xs py-1 text-center w-full"
          style={{ color: "var(--color-primary)" }}
        >
          {showAllAdvice ? "アドバイスを閉じる" : `残り ${advice.length - 2} 件を表示`}
        </button>
      )}

      {/* ナビゲーション */}
      <div className="flex gap-3 mt-2">
        <button
          onClick={() => router.push(`/sessions/${id}`)}
          className="flex-1 py-3 rounded-lg text-sm min-h-[44px]"
          style={{ background: "var(--color-surface-high)", color: "var(--color-text-muted)" }}
        >
          セッションに戻る
        </button>
        <button
          onClick={() => router.push("/")}
          className="flex-1 py-3 rounded-lg text-sm font-medium min-h-[44px]"
          style={{ background: "var(--color-primary)", color: "#fff" }}
        >
          ホームへ
        </button>
      </div>
    </div>
  );
}
