"use client";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, Cell, ReferenceLine, CartesianGrid,
} from "recharts";
import type { ExpHistoryItem } from "@/types/api";
import React from "react";

interface Props {
  history: ExpHistoryItem[];
  restSinceHours: number | null;
  nextTrainingLabel: string | null;
}

// Same position-computation logic as the finish page chart
function computeAnnotationSVG(
  ann: { dateA: string; dateB: string; restHours: number; dimTo?: boolean },
  data: { date: string }[],
  chartWidth: number,
): React.ReactNode {
  const MARGIN_LEFT = -24;
  const MARGIN_RIGHT = 8;
  const Y_AXIS_W = 32;
  const MARGIN_TOP = 26;
  const BAR_HALF = 5;

  const plotLeft = MARGIN_LEFT + Y_AXIS_W; // 8
  const plotWidth = chartWidth - MARGIN_LEFT - MARGIN_RIGHT - Y_AXIS_W; // chartWidth - 16
  const N = data.length;
  const bw = plotWidth / N;

  const idxA = data.findIndex((d) => d.date === ann.dateA);
  const idxB = data.findIndex((d) => d.date === ann.dateB);
  if (idxA < 0 || idxB < 0) return null;

  const cxA = plotLeft + (idxA + 0.5) * bw;
  const cxB = plotLeft + (idxB + 0.5) * bw;
  const x1 = cxA + BAR_HALF + 2;
  const x2 = cxB - BAR_HALF - 2;
  const mid = (x1 + x2) / 2;
  const y = MARGIN_TOP + 12;

  const restDays = ann.restHours / 24;
  const label = restDays >= 3 ? `${restDays}日` : `${ann.restHours}h`;
  const pillW = Math.max(label.length * 6.5 + 10, 26);
  const gapPx = x2 - x1;
  const key = `${ann.dateA}-${ann.dateB}`;

  // Ongoing rest to today: use accent color so it stands out
  const lineColor = ann.dimTo ? "var(--color-primary)" : "var(--color-text-muted)";
  const lineOpacity = ann.dimTo ? 0.7 : 0.5;

  if (gapPx < pillW + 6) {
    return (
      <g key={key}>
        <rect x={mid - pillW / 2} y={y - 8} width={pillW} height={15} rx={4}
          fill="var(--color-surface)" stroke={lineColor} strokeWidth={0.8} strokeOpacity={lineOpacity} />
        <text x={mid} y={y + 3} textAnchor="middle" fontSize={8}
          fill={lineColor} fillOpacity={lineOpacity} fontFamily="sans-serif">{label}</text>
      </g>
    );
  }

  return (
    <g key={key}>
      <line x1={x1} x2={x2} y1={y} y2={y}
        stroke={lineColor} strokeWidth={0.8} strokeOpacity={lineOpacity} />
      <polyline points={`${x1 + 5},${y - 3} ${x1},${y} ${x1 + 5},${y + 3}`}
        fill="none" stroke={lineColor} strokeWidth={0.8} strokeOpacity={lineOpacity} />
      <polyline points={`${x2 - 5},${y - 3} ${x2},${y} ${x2 - 5},${y + 3}`}
        fill="none" stroke={lineColor} strokeWidth={0.8} strokeOpacity={lineOpacity} />
      <rect x={mid - pillW / 2} y={y - 8} width={pillW} height={15} rx={4}
        fill="var(--color-surface)" stroke={lineColor} strokeWidth={0.8} strokeOpacity={lineOpacity} />
      <text x={mid} y={y + 3} textAnchor="middle" fontSize={8}
        fill={lineColor} fillOpacity={lineOpacity} fontFamily="sans-serif">{label}</text>
    </g>
  );
}

export function ExpTrendCard({ history, restSinceHours, nextTrainingLabel }: Props) {
  if (!history || history.length === 0) {
    return (
      <div
        className="rounded-[var(--radius-card)] p-4"
        style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
      >
        <h3 className="text-sm font-semibold mb-3">EXP 推移（過去30日）</h3>
        <p className="text-sm text-center py-4" style={{ color: "var(--color-text-muted)" }}>
          データなし
        </p>
      </div>
    );
  }

  const BAR_WIDTH = 22;
  const chartWidth = Math.max(history.length * BAR_WIDTH + 50, 320);
  const chartHeight = 155;

  // Show every 3rd label
  const tickFormatter = (_: string, index: number) =>
    index % 3 === 0 ? history[index]?.date ?? "" : "";

  // Week boundary lines
  const weekBoundaries = history
    .filter((_, i) => i > 0 && i % 7 === 0)
    .map((d) => d.date);

  // Rest annotations between consecutive training days
  const trainingIdx = history.reduce<number[]>((acc, d, i) => {
    if (d.is_training) acc.push(i);
    return acc;
  }, []);

  const annotations: { dateA: string; dateB: string; restHours: number; dimTo?: boolean }[] = [];
  for (let k = 0; k < trainingIdx.length - 1; k++) {
    const idxA = trainingIdx[k];
    const idxB = trainingIdx[k + 1];
    const restDays = idxB - idxA - 1;
    if (restDays < 1) continue;
    annotations.push({ dateA: history[idxA].date, dateB: history[idxB].date, restHours: restDays * 24 });
  }

  // Annotation from last training → today (if today is a rest day)
  const todayIdx = history.length - 1;
  const lastTrainIdx = trainingIdx.length > 0 ? trainingIdx[trainingIdx.length - 1] : -1;
  if (lastTrainIdx >= 0 && lastTrainIdx < todayIdx && restSinceHours !== null && restSinceHours > 0) {
    annotations.push({
      dateA: history[lastTrainIdx].date,
      dateB: history[todayIdx].date,
      restHours: restSinceHours,
      dimTo: true,
    });
  }

  // Format rest time for badge
  const restLabel = restSinceHours === null
    ? null
    : restSinceHours === 0
    ? "本日トレーニング済み"
    : restSinceHours < 72
    ? `${restSinceHours}時間 休養中`
    : `${restSinceHours / 24}日 休養中`;

  return (
    <div
      className="rounded-[var(--radius-card)] p-4"
      style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
    >
      <div className="flex items-baseline justify-between mb-0.5">
        <h3 className="text-sm font-semibold">EXP 推移（過去30日）</h3>
        {restLabel && (
          <span
            className="text-[11px] font-medium px-2 py-0.5 rounded-full"
            style={
              restSinceHours === 0
                ? { background: "color-mix(in srgb, var(--color-accent) 15%, transparent)", color: "var(--color-accent)" }
                : { background: "color-mix(in srgb, var(--color-primary) 12%, transparent)", color: "var(--color-primary)" }
            }
          >
            {restLabel}
          </span>
        )}
      </div>
      {nextTrainingLabel && restSinceHours !== 0 && (
        <div className="flex justify-end mb-1">
          <span className="text-[10px]" style={{ color: "var(--color-text-muted)" }}>
            次回TR推奨: {nextTrainingLabel}
          </span>
        </div>
      )}
      <div className="text-[10px] mb-2" style={{ color: "var(--color-text-muted)" }}>
        左右にスライドして確認 · 縦線 = 週の区切り
      </div>

      <div
        ref={(el) => { if (el) el.scrollLeft = el.scrollWidth; }}
        className="overflow-x-auto -mx-4 px-4"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        <div style={{ width: chartWidth, position: "relative" }}>
          <BarChart
            width={chartWidth}
            height={chartHeight}
            data={history}
            margin={{ top: 26, right: 8, left: -24, bottom: 0 }}
            barSize={10}
            barGap={4}
          >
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
              formatter={(v, _name, props) => {
                const item = props.payload as ExpHistoryItem;
                if (item?.is_today && !item?.is_training) return ["本日（未トレーニング）", ""];
                if (Number(v) === 0) return ["休養日", ""];
                return [Number(v).toLocaleString() + " EXP", ""];
              }}
              labelStyle={{ color: "var(--color-text-muted)", marginBottom: 2 }}
            />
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
              {history.map((entry) => {
                if (entry.is_today && !entry.is_training) {
                  // Drawn by overlay SVG instead (hatch pattern)
                  return <Cell key={entry.date} fill="transparent" opacity={0} />;
                }
                if (entry.is_today && entry.is_training) {
                  return <Cell key={entry.date} fill="var(--color-primary)" opacity={1} />;
                }
                return (
                  <Cell
                    key={entry.date}
                    fill={entry.is_training ? "var(--color-accent)" : "var(--color-surface-high)"}
                    opacity={entry.is_training ? 1 : 0.35}
                  />
                );
              })}
            </Bar>
          </BarChart>

          {/* Annotation + today hatch overlay SVG */}
          <svg
            width={chartWidth}
            height={chartHeight}
            style={{ position: "absolute", top: 0, left: 0, pointerEvents: "none" }}
          >
            <defs>
              <pattern id="today-hatch" patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2="5" stroke="rgba(128,128,128,0.45)" strokeWidth="1.5" />
              </pattern>
            </defs>

            {/* Today placeholder bar (hatched) — shown only when no training today */}
            {(() => {
              const todayEntry = history[history.length - 1];
              if (!todayEntry?.is_today || todayEntry.is_training) return null;

              const MARGIN_LEFT = -24;
              const MARGIN_RIGHT = 8;
              const Y_AXIS_W = 32;
              const MARGIN_TOP = 26;
              const BAR_HALF = 5;
              const plotLeft = MARGIN_LEFT + Y_AXIS_W;
              const plotWidth = chartWidth - MARGIN_LEFT - MARGIN_RIGHT - Y_AXIS_W;
              const bw = plotWidth / history.length;
              const idx = history.length - 1;
              const barLeft = plotLeft + (idx + 0.5) * bw - BAR_HALF;
              const barTop = MARGIN_TOP;
              const barH = chartHeight - MARGIN_TOP - 22; // 22 ≈ XAxis height

              return (
                <rect
                  x={barLeft} y={barTop}
                  width={BAR_HALF * 2} height={barH}
                  rx={2} ry={2}
                  fill="url(#today-hatch)"
                  stroke="rgba(128,128,128,0.5)" strokeWidth={0.8}
                  strokeDasharray="3 2"
                />
              );
            })()}

            {/* Rest annotations */}
            {annotations.map((ann) => computeAnnotationSVG(ann, history, chartWidth))}
          </svg>
        </div>
      </div>

      {/* Legend */}
      <div className="flex gap-4 mt-2 justify-end">
        <div className="flex items-center gap-1">
          <div className="w-2.5 h-2.5 rounded-sm" style={{ background: "var(--color-primary)", opacity: 0.3 }} />
          <span className="text-[10px]" style={{ color: "var(--color-text-muted)" }}>今日</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2.5 h-2.5 rounded-sm" style={{ background: "var(--color-accent)" }} />
          <span className="text-[10px]" style={{ color: "var(--color-text-muted)" }}>トレーニング日</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2.5 h-2.5 rounded-sm" style={{ background: "var(--color-surface-high)", opacity: 0.6 }} />
          <span className="text-[10px]" style={{ color: "var(--color-text-muted)" }}>休養日</span>
        </div>
      </div>
    </div>
  );
}
