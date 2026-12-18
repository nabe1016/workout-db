"use client";
import Link from "next/link";
import type { TodayInfo, HomeStats } from "@/types/api";

const STATUS_MAP = {
  rest: {
    label: "休養日",
    cta: null,
    description: "今日はしっかり回復しましょう",
    accent: "var(--color-text-muted)",
  },
  planned: {
    label: "トレーニング予定",
    cta: { label: "セッション開始", href: "/sessions" },
    description: "今日のルーティンが設定されています",
    accent: "var(--color-primary)",
  },
  in_progress: {
    label: "トレーニング中",
    cta: { label: "再開する", href: "/sessions" },
    description: "セッションを続けましょう",
    accent: "var(--color-accent)",
  },
  completed: {
    label: "完了！",
    cta: { label: "結果を見る", href: "/sessions" },
    description: "今日のトレーニングを達成しました",
    accent: "var(--color-accent)",
  },
} as const;

interface Props {
  today: TodayInfo;
  stats: HomeStats;
}

export function TodayHeroCard({ today, stats }: Props) {
  const map = STATUS_MAP[today.status];
  const ctaHref =
    map.cta && today.session_id ? `/sessions/${today.session_id}` : map.cta?.href ?? "/sessions";

  return (
    <div
      className="rounded-[var(--radius-card)] p-4"
      style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
    >
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className="text-xs mb-1" style={{ color: "var(--color-text-muted)" }}>
            {today.date}
          </div>
          <h2 className="text-xl font-bold" style={{ color: map.accent }}>
            {map.label}
          </h2>
          <p className="text-sm mt-0.5" style={{ color: "var(--color-text-muted)" }}>
            {map.description}
          </p>
        </div>
        <div className="text-right">
          <div className="text-2xl font-bold" style={{ color: "var(--color-primary)" }}>
            {stats.total_exp.toLocaleString()}
          </div>
          <div className="text-xs" style={{ color: "var(--color-text-muted)" }}>
            累計 EXP
          </div>
        </div>
      </div>

      <div className="flex gap-3 mt-3 text-sm">
        <div
          className="flex-1 p-2 rounded-lg text-center"
          style={{ background: "var(--color-surface-high)" }}
        >
          <div className="font-bold">{stats.week_count}</div>
          <div style={{ color: "var(--color-text-muted)", fontSize: "11px" }}>今週</div>
        </div>
        <div
          className="flex-1 p-2 rounded-lg text-center"
          style={{ background: "var(--color-surface-high)" }}
        >
          <div className="font-bold">{stats.total_sessions}</div>
          <div style={{ color: "var(--color-text-muted)", fontSize: "11px" }}>総セッション</div>
        </div>
        <div
          className="flex-1 p-2 rounded-lg text-center"
          style={{ background: "var(--color-surface-high)" }}
        >
          <div className="font-bold">{(stats.streak_weeks ?? 0)}週</div>
          <div style={{ color: "var(--color-text-muted)", fontSize: "11px" }}>継続中</div>
        </div>
      </div>

      {map.cta && (
        <Link
          href={ctaHref}
          className="mt-3 flex items-center justify-center w-full py-2.5 rounded-lg font-medium text-sm min-h-[44px]"
          style={{ background: "var(--color-primary)", color: "#fff" }}
        >
          {map.cta.label}
        </Link>
      )}

      {/* 休養日: 控えめな導線 */}
      {today.status === "rest" && (
        <div className="mt-3 flex gap-2">
          <Link
            href="/schedule"
            className="flex-1 flex items-center justify-center py-2 rounded-lg text-xs min-h-[44px]"
            style={{ background: "var(--color-surface-high)", color: "var(--color-text-muted)" }}
          >
            スケジュール編集
          </Link>
          <Link
            href="/sessions/new"
            className="flex-1 flex items-center justify-center py-2 rounded-lg text-xs min-h-[44px]"
            style={{ background: "var(--color-surface-high)", color: "var(--color-text-muted)" }}
          >
            臨時セッション
          </Link>
        </div>
      )}
    </div>
  );
}
