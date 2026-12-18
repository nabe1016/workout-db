"use client";
import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter, useParams } from "next/navigation";
import { apiFetch } from "@/lib/api";
import type { CategoryExp } from "@/types/api";
import { Dumbbell, Zap, Scale, Brain } from "lucide-react";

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

export default function SessionFinishPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const [result, setResult] = useState<FinishResult | null>(null);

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

  // Auto-call finish on mount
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

  return (
    <div className="flex flex-col gap-4">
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
        <div className="flex justify-center gap-4 text-sm">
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
        </div>
      </div>

      {/* アドバイス */}
      <h2 className="text-sm font-semibold px-1">アドバイス</h2>
      {advice.map((item, i) => {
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
