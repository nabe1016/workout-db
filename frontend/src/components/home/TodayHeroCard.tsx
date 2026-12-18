"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { TodayInfo, HomeStats } from "@/types/api";
import { apiFetch, ApiResponseError } from "@/lib/api";

type ExpMode = "total" | "month" | "week" | "today";
const EXP_CYCLE: ExpMode[] = ["total", "month", "week", "today"];
const EXP_LABEL: Record<ExpMode, string> = {
  total: "累計 EXP",
  month: "月間 EXP",
  week: "週間 EXP",
  today: "今日 EXP",
};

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
    accent: "var(--color-primary-text)",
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
  const router = useRouter();
  const [starting, setStarting] = useState(false);
  const [expModeIdx, setExpModeIdx] = useState(0);
  const map = STATUS_MAP[today.status];

  const expMode = EXP_CYCLE[expModeIdx];
  const expValue = {
    total: stats.total_exp,
    month: stats.month_exp ?? 0,
    week: stats.week_exp ?? 0,
    today: stats.today_exp ?? 0,
  }[expMode];

  function cycleExpMode() {
    setExpModeIdx((i) => (i + 1) % EXP_CYCLE.length);
  }

  // For in_progress / completed: direct link to existing session
  const ctaHref =
    map.cta && today.session_id ? `/sessions/${today.session_id}` : map.cta?.href ?? "/sessions";

  async function handleStartSession() {
    const routineId =
      (today.plan as Record<string, unknown> | null)?.my_set_id ??
      (today.schedule as Record<string, unknown> | null)?.my_set_id;
    if (!routineId) {
      router.push("/sessions/new");
      return;
    }
    setStarting(true);
    try {
      const res = await apiFetch<{ session_id: number }>("/sessions", {
        method: "POST",
        body: JSON.stringify({ routine_id: routineId }),
      });
      router.push(`/sessions/${res.session_id}`);
    } catch (err) {
      if (err instanceof ApiResponseError && err.status === 409) {
        const body = err.body as { session_id?: number };
        if (body?.session_id) {
          router.push(`/sessions/${body.session_id}`);
          return;
        }
      }
      router.push("/sessions/new");
    } finally {
      setStarting(false);
    }
  }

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
        <button
          onClick={cycleExpMode}
          className="text-right rounded-lg p-1 -m-1 transition-opacity active:opacity-60"
          title="タップで切り替え"
        >
          <div className="text-2xl font-bold" style={{ color: "var(--color-primary-text)" }}>
            {expValue.toLocaleString()}
          </div>
          <div className="text-xs flex items-center gap-1 justify-end" style={{ color: "var(--color-text-muted)" }}>
            {EXP_LABEL[expMode]}
            <span style={{ fontSize: "9px", opacity: 0.6 }}>▶</span>
          </div>
        </button>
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

      {/* planned: POST to create session, then navigate */}
      {today.status === "planned" && (
        <button
          onClick={handleStartSession}
          disabled={starting}
          className="mt-3 flex items-center justify-center w-full py-2.5 rounded-lg font-medium text-sm min-h-[44px]"
          style={{ background: "var(--color-primary)", color: "#fff", opacity: starting ? 0.7 : 1 }}
        >
          {starting ? "準備中..." : "セッション開始"}
        </button>
      )}

      {/* in_progress / completed: link to existing session */}
      {(today.status === "in_progress" || today.status === "completed") && map.cta && (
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
