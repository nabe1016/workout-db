"use client";
import { Lightbulb } from "lucide-react";

const TIPS = [
  "高負荷トレーニングは週2〜3回が回復に最適です。",
  "プログレッシブオーバーロード：毎週少しずつ重量か回数を増やしましょう。",
  "睡眠中に成長ホルモンが分泌されます。7〜9時間の睡眠を確保しましょう。",
  "タンパク質は体重1kgあたり1.6〜2.2gが筋肉合成に効果的です。",
  "セット間の休憩は筋力種目で2〜3分、筋肥大種目で60〜90秒が目安です。",
  "12回以上できたら重量を増やすサインです（レップ範囲を守りましょう）。",
];

function getDailyTip(): string {
  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000
  );
  return TIPS[dayOfYear % TIPS.length];
}

export function CoachTipCard() {
  return (
    <div
      className="rounded-[var(--radius-card)] p-4 flex items-start gap-3"
      style={{
        background: "var(--color-surface)",
        border: "1px solid var(--color-border)",
      }}
    >
      <div
        className="mt-0.5 shrink-0 p-1.5 rounded-lg"
        style={{ background: "rgba(124,92,252,0.15)" }}
      >
        <Lightbulb size={16} style={{ color: "var(--color-primary-text)" }} />
      </div>
      <div>
        <div className="text-xs font-semibold mb-1" style={{ color: "var(--color-primary-text)" }}>
          今日のヒント
        </div>
        <p className="text-sm leading-relaxed" style={{ color: "var(--color-text-muted)" }}>
          {getDailyTip()}
        </p>
      </div>
    </div>
  );
}
