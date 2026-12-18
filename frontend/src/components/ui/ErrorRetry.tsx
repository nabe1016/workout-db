"use client";

export function ErrorRetry({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 py-8 text-center">
      <p style={{ color: "var(--color-danger)" }}>{message}</p>
      <button
        onClick={onRetry}
        className="px-4 py-2 rounded-lg text-sm font-medium min-h-[44px]"
        style={{ background: "var(--color-surface-high)", color: "var(--color-text)" }}
      >
        再試行
      </button>
    </div>
  );
}
