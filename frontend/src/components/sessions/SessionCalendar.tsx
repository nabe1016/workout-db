"use client";
import { useState } from "react";
import type { SessionSummary } from "@/types/api";

const DOW_LABELS = ["日", "月", "火", "水", "木", "金", "土"];

function formatYM(year: number, month: number) {
  return `${year}年${month + 1}月`;
}

function toISO(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

interface Props {
  sessions: SessionSummary[];
  todayISO: string;
}

export function SessionCalendar({ sessions, todayISO }: Props) {
  const todayDate = new Date(todayISO + "T00:00:00");
  const [viewDate, setViewDate] = useState(
    new Date(todayDate.getFullYear(), todayDate.getMonth(), 1)
  );

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const trainingDates = new Set(sessions.map((s) => s.session_date));
  const expByDate = Object.fromEntries(sessions.map((s) => [s.session_date, s.total_exp]));

  const firstDow = new Date(year, month, 1).getDay(); // 0=Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Build grid: leading empty cells + day numbers
  const cells: (number | null)[] = [
    ...Array.from({ length: firstDow }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  // Pad to full weeks
  while (cells.length % 7 !== 0) cells.push(null);

  function prevMonth() {
    setViewDate(new Date(year, month - 1, 1));
  }
  function nextMonth() {
    setViewDate(new Date(year, month + 1, 1));
  }
  const canGoNext =
    year < todayDate.getFullYear() ||
    (year === todayDate.getFullYear() && month < todayDate.getMonth());

  return (
    <div
      className="rounded-[var(--radius-card)] p-4"
      style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <button
          onClick={prevMonth}
          className="w-8 h-8 flex items-center justify-center rounded-lg text-sm"
          style={{ background: "var(--color-surface-high)", color: "var(--color-text)" }}
        >
          ‹
        </button>
        <span className="font-semibold text-sm">{formatYM(year, month)}</span>
        <button
          onClick={nextMonth}
          disabled={!canGoNext}
          className="w-8 h-8 flex items-center justify-center rounded-lg text-sm"
          style={{
            background: "var(--color-surface-high)",
            color: canGoNext ? "var(--color-text)" : "var(--color-border)",
          }}
        >
          ›
        </button>
      </div>

      {/* Day-of-week headers */}
      <div className="grid grid-cols-7 mb-1">
        {DOW_LABELS.map((d, i) => (
          <div
            key={d}
            className="text-center"
            style={{
              fontSize: "11px",
              color: i === 0 ? "var(--color-danger)" : i === 6 ? "var(--color-upper)" : "var(--color-text-muted)",
            }}
          >
            {d}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-y-1">
        {cells.map((day, idx) => {
          if (day === null) return <div key={`e-${idx}`} />;
          const iso = toISO(year, month, day);
          const isToday = iso === todayISO;
          const hasSession = trainingDates.has(iso);
          const isFuture = iso > todayISO;

          return (
            <div
              key={iso}
              className="flex flex-col items-center py-0.5"
            >
              <div
                className="w-7 h-7 flex items-center justify-center rounded-full text-xs font-medium"
                style={{
                  background: isToday ? "var(--color-primary)" : "transparent",
                  color: isToday
                    ? "#fff"
                    : isFuture
                    ? "var(--color-border)"
                    : "var(--color-text)",
                }}
              >
                {day}
              </div>
              {hasSession ? (
                <span style={{ fontSize: "10px", lineHeight: 1, color: "var(--color-accent)" }}>
                  ★
                </span>
              ) : (
                <span style={{ fontSize: "10px", lineHeight: 1, opacity: 0 }}>★</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
