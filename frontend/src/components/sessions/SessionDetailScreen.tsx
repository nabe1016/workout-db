"use client";
import { useState, useRef, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { SessionDetailResponse, SessionExercise, ToggleSetResult, CategoryExp, ExerciseMaster } from "@/types/api";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorRetry } from "@/components/ui/ErrorRetry";
import { Trash2 } from "lucide-react";

/** ウェイト選択肢: 1kg刻み 0〜200kg */
const WEIGHT_OPTIONS = Array.from({ length: 201 }, (_, i) => i);

/** Rep数選択肢: 1〜30 */
const REPS_OPTIONS = Array.from({ length: 30 }, (_, i) => i + 1);

function ExerciseWeightRepsEditor({
  ex,
  onSave,
}: {
  ex: SessionExercise;
  onSave: (seId: number, weight: number | null, reps: number) => void;
}) {
  const [weight, setWeight] = useState<string>(
    ex.weight_setting != null ? String(Math.round(ex.weight_setting)) : ""
  );
  const [reps, setReps] = useState<string>(String(ex.reps ?? 8));
  const isFirst = useRef(true);
  const hasWeight = ex.weight_setting != null;

  useEffect(() => {
    if (isFirst.current) { isFirst.current = false; return; }
    const timer = setTimeout(() => {
      onSave(ex.id, hasWeight ? parseInt(weight) : null, parseInt(reps));
    }, 500);
    return () => clearTimeout(timer);
  }, [weight, reps]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mb-3 flex gap-3 items-end flex-wrap">
      {hasWeight && (
        <div className="flex flex-col gap-0.5">
          <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>ウェイト</span>
          <select
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            className="rounded-lg px-2 py-1.5 text-sm font-medium min-h-[40px]"
            style={{
              background: "var(--color-surface-high)",
              color: "var(--color-text)",
              border: "1px solid var(--color-border)",
            }}
          >
            {WEIGHT_OPTIONS.map((w) => (
              <option key={w} value={w}>{w} kg</option>
            ))}
          </select>
        </div>
      )}
      <div className="flex flex-col gap-0.5">
        <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>Rep数</span>
        <select
          value={reps}
          onChange={(e) => setReps(e.target.value)}
          className="rounded-lg px-2 py-1.5 text-sm font-medium min-h-[40px]"
          style={{
            background: "var(--color-surface-high)",
            color: "var(--color-text)",
            border: "1px solid var(--color-border)",
          }}
        >
          {REPS_OPTIONS.map((r) => (
            <option key={r} value={r}>{r} reps</option>
          ))}
        </select>
      </div>
    </div>
  );
}

function getSetCompleted(ex: SessionExercise, n: number): boolean {
  const key = `set${n}_completed` as keyof SessionExercise;
  return !!ex[key];
}

/** ユニラテラル種目は左右ペアで表示（1左/1右 … 5左/5右）、通常は最大3セット */
function buildSetNums(ex: SessionExercise): number[] {
  if (ex.unilateral_type) {
    // セット6まで常時表示、セット7-10は前のセットが完了済みなら表示
    const nums = [1, 2, 3, 4, 5, 6];
    for (const n of [7, 8, 9, 10]) {
      if (getSetCompleted(ex, n - 1) || getSetCompleted(ex, n)) {
        nums.push(n);
      }
    }
    return nums;
  }
  // 通常種目：完了済みの次のセットまで表示（最大6）
  // 例: 3セット全完了 → [1,2,3,4] になり4セット目が押せる
  const MAX_SETS = 6;
  const nums: number[] = [];
  for (let n = 1; n <= MAX_SETS; n++) {
    nums.push(n);
    if (!getSetCompleted(ex, n)) break;
  }
  return nums;
}

function SetButton({
  ex,
  setNum,
  onToggle,
}: {
  ex: SessionExercise;
  setNum: number;
  onToggle: (seId: number, setNum: number) => void;
}) {
  const completed = getSetCompleted(ex, setNum);
  let label = String(setNum);
  if (ex.unilateral_type) {
    const pairNum = Math.ceil(setNum / 2);
    const limb = ex.unilateral_type === "foot" ? "足" : "手";
    const side = setNum % 2 === 1 ? "左" : "右";
    label = `${pairNum}${side}${limb}`;
  }
  return (
    <button
      onClick={() => onToggle(ex.id, setNum)}
      className="rounded text-xs font-bold min-h-[44px] px-2"
      style={{
        minWidth: ex.unilateral_type ? "3.2rem" : "2.75rem",
        background: completed ? "var(--color-accent)" : "var(--color-surface-high)",
        color: completed ? "#000" : "var(--color-text-muted)",
      }}
    >
      {label}
    </button>
  );
}

const DURATION_OPTS = [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,25,30,35,40,45,50,55,60,70,80,90];
const CALORIE_OPTS = [10,20,30,40,50,60,70,80,90,100,110,120,130,140,150,160,170,180,190,200,220,250,300,350,400,500];
const TREADMILL_RPM_OPTS = [50,55,60,65,70,75,80,85,90,95,100,105,110,115,120,125,130,135,140,145,150,160,170,180,190,200];
const INCLINE_OPTS = [0,0.5,1,1.5,2,2.5,3,3.5,4,4.5,5,6,7,8,9,10,12,15];
const RESISTANCE_OPTS = Array.from({length: 25}, (_, i) => i + 1);
const BIKE_RPM_OPTS = [30,35,40,45,50,55,60,65,70,75,80,85,90,95,100,105,110,115,120];

function CardioCard({
  ex,
  sessionId,
  finished,
  onToggle,
  onSave,
  onDeleted,
}: {
  ex: SessionExercise;
  sessionId: number;
  finished: boolean;
  onToggle: (seId: number, setNum: number) => void;
  onSave: (seId: number, params: Record<string, number | null>) => void;
  onDeleted: () => void;
}) {
  const isBike = ex.cardio_subtype === "bike";
  const isDone = !!ex.set1_completed;

  const [duration, setDuration] = useState(String(ex.cardio_duration_min ?? ""));
  const [rpm, setRpm] = useState(String(ex.cardio_rpm ?? ""));
  const [incline, setIncline] = useState(String(ex.cardio_incline ?? "0"));
  const [resistance, setResistance] = useState(String(ex.weight_setting != null ? ex.weight_setting : ""));
  const [calories, setCalories] = useState(String(ex.cardio_calories ?? ""));

  const previewExp = useMemo(() => {
    const cal = Number(calories) || 0;
    if (cal) return cal * 10;
    const d = Number(duration) || 0;
    const r = Number(rpm) || 0;
    if (!d || !r) return 0;
    if (isBike) {
      const res = Number(resistance) || 0;
      if (!res) return 0;
      return Math.round(res * r * d * 0.1);
    }
    const inc = Number(incline) || 0;
    return Math.round(r * d * (1 + inc * 0.05) * 0.5);
  }, [calories, duration, rpm, incline, resistance, isBike]);

  function saveWith(overrides: Partial<{duration: string; rpm: string; incline: string; resistance: string; calories: string}>) {
    const d = overrides.duration ?? duration;
    const r = overrides.rpm ?? rpm;
    const inc = overrides.incline ?? incline;
    const res = overrides.resistance ?? resistance;
    const cal = overrides.calories ?? calories;
    const params: Record<string, number | null> = {
      cardio_duration_min: Number(d) || null,
      cardio_calories: Number(cal) || null,
    };
    if (isBike) {
      params.cardio_resistance = Number(res) || null;
      params.cardio_rpm = Number(r) || null;
    } else {
      params.cardio_rpm = Number(r) || null;
      params.cardio_incline = Number(inc) || null;
    }
    onSave(ex.id, params);
  }

  const selClass = "rounded-lg px-2 py-1.5 text-sm font-medium min-h-[44px] w-full text-center appearance-none cursor-pointer";
  const selStyle = (highlight?: boolean) => ({
    background: "var(--color-surface-high)",
    color: "var(--color-text)",
    border: `1px solid ${highlight ? "var(--color-accent)" : "var(--color-border)"}`,
  });

  function Sel({ label, value, opts, onChange, highlight }: {
    label: string; value: string; opts: number[];
    onChange: (v: string) => void; highlight?: boolean;
  }) {
    return (
      <div className="flex flex-col gap-0.5">
        <span className="text-xs text-center" style={{ color: "var(--color-text-muted)" }}>{label}</span>
        <select value={value} onChange={(e) => onChange(e.target.value)} className={selClass} style={selStyle(highlight)}>
          <option value="">—</option>
          {opts.map((o) => <option key={o} value={String(o)}>{o}</option>)}
        </select>
      </div>
    );
  }

  return (
    <div
      className="p-4 rounded-[var(--radius-card)]"
      style={{
        background: isDone
          ? "color-mix(in srgb, var(--color-accent) 10%, var(--color-surface))"
          : "var(--color-surface)",
        border: isDone
          ? "1px solid color-mix(in srgb, var(--color-accent) 50%, var(--color-border))"
          : "1px solid var(--color-border)",
      }}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0">
          <span className="font-medium">{ex.exercise_name}</span>
          <span className="ml-2 text-xs" style={{ color: "var(--color-text-muted)" }}>
            {ex.body_part}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-sm font-bold" style={{ color: "var(--color-primary-text)" }}>
            {(ex.exp_earned ?? previewExp).toLocaleString()} EXP
          </span>
          {!finished && (
            <ExerciseDeleteButton seId={ex.id} onDeleted={onDeleted} />
          )}
        </div>
      </div>

      {finished ? (
        <div className="text-sm" style={{ color: "var(--color-text-muted)" }}>
          {isBike
            ? `負荷 ${ex.weight_setting ?? "—"} / RPM ${ex.cardio_rpm ?? "—"} / ${ex.cardio_duration_min ?? "—"}分`
            : `回転数 ${ex.cardio_rpm ?? "—"} / 傾斜 ${ex.cardio_incline ?? 0}% / ${ex.cardio_duration_min ?? "—"}分`}
          {ex.cardio_calories ? ` / ${ex.cardio_calories} kcal` : ""}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            <Sel label="時間（分）" value={duration} opts={DURATION_OPTS}
              onChange={(v) => { setDuration(v); saveWith({duration: v}); }} />
            <Sel label="カロリー (kcal)" value={calories} opts={CALORIE_OPTS} highlight={!!calories}
              onChange={(v) => { setCalories(v); saveWith({calories: v}); }} />
            {isBike ? (
              <Sel label="負荷レベル" value={resistance} opts={RESISTANCE_OPTS}
                onChange={(v) => { setResistance(v); saveWith({resistance: v}); }} />
            ) : (
              <Sel label="回転数/分" value={rpm} opts={TREADMILL_RPM_OPTS}
                onChange={(v) => { setRpm(v); saveWith({rpm: v}); }} />
            )}
            {isBike ? (
              <Sel label="RPM" value={rpm} opts={BIKE_RPM_OPTS}
                onChange={(v) => { setRpm(v); saveWith({rpm: v}); }} />
            ) : (
              <Sel label="傾斜 %" value={incline} opts={INCLINE_OPTS}
                onChange={(v) => { setIncline(v); saveWith({incline: v}); }} />
            )}
          </div>
          {previewExp > 0 && !isDone && (
            <p className="text-xs text-center" style={{ color: "var(--color-text-muted)" }}>
              予測 {previewExp.toLocaleString()} EXP
            </p>
          )}
          <button
            onClick={() => onToggle(ex.id, 1)}
            className="w-full py-2.5 rounded-lg text-sm font-bold min-h-[44px]"
            style={{
              background: isDone ? "var(--color-accent)" : "var(--color-surface-high)",
              color: isDone ? "#000" : "var(--color-text-muted)",
            }}
          >
            {isDone ? "完了済み ✓" : "完了"}
          </button>
        </div>
      )}
    </div>
  );
}

function ExerciseDeleteButton({
  seId,
  onDeleted,
}: {
  seId: number;
  onDeleted: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const del = useMutation({
    mutationFn: () =>
      apiFetch(`/session-exercises/${seId}`, { method: "DELETE" }),
    onSuccess: () => { setConfirming(false); onDeleted(); },
    onError: (e: Error) => setErrMsg(e.message),
  });

  if (errMsg) {
    return (
      <span
        className="text-xs"
        style={{ color: "var(--color-danger)", cursor: "pointer" }}
        onClick={() => { setErrMsg(null); setConfirming(false); }}
      >
        {errMsg} ✕
      </span>
    );
  }

  if (confirming) {
    return (
      <div className="flex items-center gap-1">
        <button
          onClick={(e) => { e.stopPropagation(); del.mutate(); }}
          disabled={del.isPending}
          className="text-xs font-semibold px-3 py-2 rounded min-h-[44px]"
          style={{ background: "var(--color-danger)", color: "#fff", opacity: del.isPending ? 0.6 : 1 }}
        >
          {del.isPending ? "…" : "削除"}
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); setConfirming(false); }}
          className="text-xs px-3 py-2 rounded min-h-[44px]"
          style={{ background: "var(--color-surface-high)", color: "var(--color-text-muted)" }}
        >
          ✕
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={(e) => { e.stopPropagation(); setConfirming(true); }}
      className="flex items-center justify-center rounded min-h-[44px] min-w-[44px]"
      style={{ color: "var(--color-text-muted)" }}
      aria-label="種目を削除"
    >
      <Trash2 size={16} />
    </button>
  );
}

function AddExerciseModal({
  sessionId,
  onAdded,
  onClose,
}: {
  sessionId: number;
  onAdded: () => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newBodyPart, setNewBodyPart] = useState("上肢");
  const [newCardioSubtype, setNewCardioSubtype] = useState("");
  const qc = useQueryClient();

  const { data } = useQuery<{ exercises: ExerciseMaster[] }>({
    queryKey: ["exercises"],
    queryFn: () => apiFetch("/exercises"),
    staleTime: 5 * 60 * 1000,
  });
  const addMutation = useMutation({
    mutationFn: (exerciseId: number) =>
      apiFetch(`/sessions/${sessionId}/exercises`, {
        method: "POST",
        body: JSON.stringify({ exercise_id: exerciseId }),
      }),
    onSuccess: () => { onAdded(); onClose(); },
  });
  const createMutation = useMutation({
    mutationFn: async () => {
      const name = newName.trim() || search.trim();
      if (!name) return;
      const ex = await apiFetch<{ id: number }>("/exercises", {
        method: "POST",
        body: JSON.stringify({
          name,
          body_part: newBodyPart,
          cardio_subtype: newBodyPart === "有酸素" ? (newCardioSubtype || null) : null,
        }),
      });
      await apiFetch(`/sessions/${sessionId}/exercises`, {
        method: "POST",
        body: JSON.stringify({ exercise_id: ex.id }),
      });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["exercises"] }); onAdded(); onClose(); },
  });

  const filtered = (data?.exercises ?? []).filter((ex) => {
    if (!search) return true;
    return (
      ex.name.toLowerCase().includes(search.toLowerCase()) ||
      ex.body_part?.toLowerCase().includes(search.toLowerCase())
    );
  });

  const BODY_PART_ORDER = ["上肢", "下肢", "体幹", "有酸素"];
  const grouped = BODY_PART_ORDER.map((part) => ({
    part,
    items: filtered.filter((ex) => ex.body_part === part),
  })).filter((g) => g.items.length > 0);
  const otherItems = filtered.filter((ex) => !BODY_PART_ORDER.includes(ex.body_part ?? ""));
  if (otherItems.length > 0) grouped.push({ part: "その他", items: otherItems });

  const selStyle = {
    background: "var(--color-surface-high)",
    color: "var(--color-text)",
    border: "1px solid var(--color-border)",
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col"
      style={{ background: "var(--color-background)" }}
    >
      {/* Header */}
      <div
        className="flex items-center gap-3 px-4 py-3 shrink-0"
        style={{ borderBottom: "1px solid var(--color-border)" }}
      >
        <button
          onClick={onClose}
          className="text-sm font-medium min-h-[44px] px-2"
          style={{ color: "var(--color-text-muted)" }}
        >
          キャンセル
        </button>
        <h2 className="flex-1 text-center font-bold">種目を追加</h2>
        <div style={{ width: "60px" }} />
      </div>

      {/* Search */}
      <div className="px-4 py-2 shrink-0">
        <input
          type="search"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setShowCreate(false); }}
          placeholder="種目名・部位で検索"
          className="w-full px-3 py-2 rounded-lg text-sm min-h-[40px]"
          style={selStyle}
          autoFocus
        />
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto px-4 pb-8">
        {grouped.map(({ part, items }) => (
          <div key={part} className="mb-4">
            <div
              className="text-xs font-semibold py-1 mb-1"
              style={{ color: "var(--color-text-muted)" }}
            >
              {part}
            </div>
            {items.map((ex) => (
              <button
                key={ex.id}
                onClick={() => addMutation.mutate(ex.id)}
                disabled={addMutation.isPending}
                className="w-full text-left px-3 py-3 rounded-lg mb-1 flex items-center justify-between min-h-[48px]"
                style={{
                  background: "var(--color-surface)",
                  border: "1px solid var(--color-border)",
                  opacity: addMutation.isPending ? 0.6 : 1,
                }}
              >
                <span className="text-sm font-medium">{ex.name}</span>
                {ex.one_rep_max && (
                  <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>
                    1RM {ex.one_rep_max} kg
                  </span>
                )}
              </button>
            ))}
          </div>
        ))}

        {/* 新規種目登録 */}
        {(filtered.length === 0 || showCreate) ? (
          <div
            className="mt-2 p-4 rounded-lg flex flex-col gap-3"
            style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
          >
            <p className="text-sm font-semibold">新しい種目を登録</p>
            <input
              type="text"
              value={newName || search}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="種目名を入力"
              className="px-3 py-2 rounded-lg text-sm min-h-[44px]"
              style={selStyle}
            />
            <select
              value={newBodyPart}
              onChange={(e) => { setNewBodyPart(e.target.value); setNewCardioSubtype(""); }}
              className="px-3 py-2 rounded-lg text-sm min-h-[44px] appearance-none"
              style={selStyle}
            >
              <option value="上肢">上肢</option>
              <option value="下肢">下肢</option>
              <option value="体幹">体幹</option>
              <option value="有酸素">有酸素</option>
            </select>
            {newBodyPart === "有酸素" && (
              <select
                value={newCardioSubtype}
                onChange={(e) => setNewCardioSubtype(e.target.value)}
                className="px-3 py-2 rounded-lg text-sm min-h-[44px] appearance-none"
                style={selStyle}
              >
                <option value="">マシン選択（任意）</option>
                <option value="treadmill">トレッドミル</option>
                <option value="bike">バイク</option>
              </select>
            )}
            <button
              onClick={() => createMutation.mutate()}
              disabled={createMutation.isPending || !(newName.trim() || search.trim())}
              className="w-full py-3 rounded-lg text-sm font-bold min-h-[44px]"
              style={{
                background: "var(--color-accent)",
                color: "#000",
                opacity: createMutation.isPending ? 0.6 : 1,
              }}
            >
              {createMutation.isPending ? "登録中..." : "登録してセッションに追加"}
            </button>
          </div>
        ) : (
          <button
            onClick={() => { setShowCreate(true); setNewName(search); }}
            className="w-full py-3 rounded-lg text-sm font-bold min-h-[44px] mt-2"
            style={{
              background: "var(--color-surface-high)",
              color: "var(--color-text-muted)",
              border: "1px dashed var(--color-border)",
            }}
          >
            ＋ 新しい種目を登録
          </button>
        )}
      </div>
    </div>
  );
}

function DeleteButton({ sessionId }: { sessionId: number }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const del = useMutation({
    mutationFn: () =>
      apiFetch(`/sessions/${sessionId}`, { method: "DELETE" }),
    onSuccess: () => router.replace("/sessions"),
    onError: (err: Error) => setErrorMsg(err.message),
  });

  if (errorMsg) {
    return (
      <span className="text-xs" style={{ color: "var(--color-danger)" }}>
        {errorMsg}
      </span>
    );
  }

  if (confirming) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>削除しますか？</span>
        <button
          onClick={() => del.mutate()}
          disabled={del.isPending}
          className="text-xs font-semibold px-3 py-2 rounded-md min-h-[36px]"
          style={{ background: "var(--color-danger)", color: "#fff", opacity: del.isPending ? 0.6 : 1 }}
        >
          削除
        </button>
        <button
          onClick={() => setConfirming(false)}
          className="text-xs px-3 py-2 rounded-md min-h-[36px]"
          style={{ background: "var(--color-surface-high)", color: "var(--color-text-muted)" }}
        >
          キャンセル
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={() => setConfirming(true)}
      className="flex items-center justify-center rounded-lg"
      style={{ color: "var(--color-text-muted)", minWidth: 44, minHeight: 44 }}
      aria-label="セッションを削除"
    >
      <Trash2 size={20} />
    </button>
  );
}

export function SessionDetailScreen({ sessionId }: { sessionId: number }) {
  const router = useRouter();
  const [finishing, setFinishing] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const qc = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useQuery<SessionDetailResponse>({
    queryKey: ["session", sessionId],
    queryFn: () => apiFetch<SessionDetailResponse>(`/sessions/${sessionId}`),
  });

  const toggle = useMutation<
    ToggleSetResult,
    Error,
    { seId: number; setNum: number },
    { prev: SessionDetailResponse | undefined }
  >({
    mutationFn: ({ seId, setNum }) =>
      apiFetch<ToggleSetResult>(`/session-exercises/${seId}/toggle-set`, {
        method: "POST",
        body: JSON.stringify({ set_num: setNum }),
      }),
    onMutate: async ({ seId, setNum }) => {
      await qc.cancelQueries({ queryKey: ["session", sessionId] });
      const prev = qc.getQueryData<SessionDetailResponse>(["session", sessionId]);
      if (prev) {
        const key = `set${setNum}_completed` as keyof SessionExercise;
        qc.setQueryData<SessionDetailResponse>(["session", sessionId], {
          ...prev,
          exercises: prev.exercises.map((ex) =>
            ex.id === seId ? { ...ex, [key]: !ex[key] } : ex
          ),
        });
      }
      return { prev };
    },
    onSuccess: (result, { seId }) => {
      // サーバーから返ってきたexp・category_expで即時同期（refetch前に反映）
      qc.setQueryData<SessionDetailResponse>(["session", sessionId], (old) => {
        if (!old) return old;
        return {
          ...old,
          session: { ...old.session, total_exp: result.session_total_exp },
          category_exp: result.category_exp,
          exercises: old.exercises.map((ex) =>
            ex.id === seId ? { ...ex, exp_earned: result.exp_earned } : ex
          ),
        };
      });
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        qc.setQueryData(["session", sessionId], ctx.prev);
      }
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["session", sessionId] });
    },
  });

  const skipToggle = useMutation({
    mutationFn: (seId: number) =>
      apiFetch(`/session-exercises/${seId}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "skip" }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["session", sessionId] });
    },
  });

  const completeToggle = useMutation({
    mutationFn: (seId: number) =>
      apiFetch(`/session-exercises/${seId}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "complete" }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["session", sessionId] });
    },
  });

  const quickEdit = useMutation({
    mutationFn: ({ seId, weight, reps }: { seId: number; weight: number | null; reps: number }) => {
      const body = weight != null ? { weight_to_orm: weight, reps } : { reps };
      return apiFetch(`/session-exercises/${seId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["session", sessionId] });
    },
  });

  const cardioEdit = useMutation({
    mutationFn: ({ seId, params }: { seId: number; params: Record<string, number | null> }) =>
      apiFetch<{ session_total_exp: number; category_exp: CategoryExp }>(
        `/session-exercises/${seId}`,
        { method: "PATCH", body: JSON.stringify(params) }
      ),
    onSuccess: (result) => {
      qc.setQueryData<SessionDetailResponse>(["session", sessionId], (old) => {
        if (!old) return old;
        return {
          ...old,
          session: { ...old.session, total_exp: result.session_total_exp },
          category_exp: result.category_exp,
        };
      });
    },
  });

  async function handleFinish() {
    setFinishing(true);
    try {
      await apiFetch(`/sessions/${sessionId}/finish`, { method: "POST", body: JSON.stringify({}) });
      router.push(`/sessions/${sessionId}/finish`);
    } catch {
      // If results page not ready, just refresh
      qc.invalidateQueries({ queryKey: ["session", sessionId] });
    } finally {
      setFinishing(false);
    }
  }

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-24 w-full" />
        ))}
      </div>
    );
  }
  if (isError) {
    return <ErrorRetry message={(error as Error).message} onRetry={() => refetch()} />;
  }
  if (!data) return null;

  const { session, exercises, category_exp } = data;
  const totalExp = session.total_exp ?? 0;

  return (
    <div className="flex flex-col gap-4">
      <div
        className="sticky z-20 -mx-4 px-4 py-3"
        style={{
          top: "3rem",
          background: "var(--color-background)",
          borderBottom: "1px solid var(--color-border)",
        }}
      >
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold">{session.session_date}</h1>
          <div className="flex items-center gap-3">
            <span className="font-bold text-lg" style={{ color: "var(--color-primary-text)" }}>
              {totalExp.toLocaleString()} EXP
            </span>
            {session.finished_at ? (
              <button
                onClick={() => setEditMode((v) => !v)}
                className="text-xs px-3 py-1.5 rounded-lg min-h-[36px] font-semibold"
                style={{
                  background: editMode ? "var(--color-accent)" : "var(--color-surface-high)",
                  color: editMode ? "#000" : "var(--color-text-muted)",
                }}
              >
                {editMode ? "完了" : "編集"}
              </button>
            ) : (
              <DeleteButton sessionId={sessionId} />
            )}
          </div>
        </div>
        <div className="flex gap-3 mt-1 text-xs flex-wrap">
          <span style={{ color: "var(--color-upper)" }}>上肢 {category_exp.上肢.toLocaleString()}</span>
          <span style={{ color: "var(--color-lower)" }}>下肢 {category_exp.下肢.toLocaleString()}</span>
          <span style={{ color: "var(--color-core)" }}>体幹 {category_exp.体幹.toLocaleString()}</span>
          {(category_exp.有酸素 ?? 0) > 0 && (
            <span style={{ color: "var(--color-text-muted)" }}>有酸素 {(category_exp.有酸素 ?? 0).toLocaleString()}</span>
          )}
          {(() => {
            const other = totalExp - category_exp.上肢 - category_exp.下肢 - category_exp.体幹 - (category_exp.有酸素 ?? 0);
            return other > 0 ? (
              <span style={{ color: "var(--color-text-muted)" }}>その他 {other.toLocaleString()}</span>
            ) : null;
          })()}
        </div>
      </div>

      {exercises.map((ex) => {
        if (ex.cardio_subtype) {
          return (
            <CardioCard
              key={ex.id}
              ex={ex}
              sessionId={sessionId}
              finished={!editMode && !!session.finished_at}
              onToggle={(seId, setNum) => toggle.mutate({ seId, setNum })}
              onSave={(seId, params) => cardioEdit.mutate({ seId, params })}
              onDeleted={() => qc.invalidateQueries({ queryKey: ["session", sessionId] })}
            />
          );
        }

        if (ex.skipped) {
          return (
            <div
              key={ex.id}
              className="px-4 py-3 rounded-[var(--radius-card)] flex items-center justify-between"
              style={{
                background: "var(--color-surface)",
                border: "1px solid var(--color-border)",
                opacity: 0.5,
              }}
            >
              <div>
                <span className="text-sm font-medium" style={{ color: "var(--color-text-muted)" }}>
                  {ex.exercise_name}
                </span>
                <span className="ml-2 text-xs" style={{ color: "var(--color-text-muted)" }}>スキップ済み</span>
              </div>
              {(!session.finished_at || editMode) && (
                <button
                  onClick={() => skipToggle.mutate(ex.id)}
                  disabled={skipToggle.isPending}
                  className="text-xs px-3 py-1.5 rounded-lg min-h-[36px]"
                  style={{ background: "var(--color-surface-high)", color: "var(--color-text-muted)" }}
                >
                  元に戻す
                </button>
              )}
            </div>
          );
        }

        const setNums = buildSetNums(ex);
        const doneCount = [1,2,3,4,5,6,7,8,9,10].filter((n) => getSetCompleted(ex, n)).length;
        const isCompleted = !!ex.completed;
        return (
          <div
            key={ex.id}
            className="p-4 rounded-[var(--radius-card)]"
            style={{
              background: isCompleted
                ? "color-mix(in srgb, var(--color-accent) 10%, var(--color-surface))"
                : "var(--color-surface)",
              border: isCompleted
                ? "1px solid color-mix(in srgb, var(--color-accent) 50%, var(--color-border))"
                : "1px solid var(--color-border)",
            }}
          >
            <div className="flex items-start justify-between mb-2">
              <div className="flex-1 min-w-0">
                <span className="font-medium">{ex.exercise_name}</span>
                <span className="ml-2 text-xs" style={{ color: "var(--color-text-muted)" }}>
                  {ex.body_part}
                  {ex.unilateral_type && " ・片側"}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!session.finished_at && (
                  <>
                    <button
                      onClick={() => completeToggle.mutate(ex.id)}
                      disabled={completeToggle.isPending}
                      className="flex items-center justify-center rounded min-h-[36px] min-w-[36px] text-lg"
                      style={{
                        background: isCompleted ? "var(--color-accent)" : "var(--color-surface-high)",
                        opacity: completeToggle.isPending ? 0.6 : 1,
                      }}
                      aria-label="完了"
                    >
                      ✅
                    </button>
                    <button
                      onClick={() => skipToggle.mutate(ex.id)}
                      disabled={skipToggle.isPending}
                      className="flex items-center justify-center rounded min-h-[36px] min-w-[36px] text-lg"
                      style={{
                        background: "var(--color-surface-high)",
                        opacity: skipToggle.isPending ? 0.6 : 1,
                      }}
                      aria-label="スキップ"
                    >
                      ⏭️
                    </button>
                  </>
                )}
                {(!session.finished_at || editMode) && (
                  <ExerciseDeleteButton
                    seId={ex.id}
                    onDeleted={() => qc.invalidateQueries({ queryKey: ["session", sessionId] })}
                  />
                )}
                <span className="text-sm font-bold" style={{ color: "var(--color-primary-text)" }}>
                  {(ex.exp_earned ?? 0).toLocaleString()} EXP
                </span>
              </div>
            </div>

            {/* 完了時: サマリー表示 / 未完了: エディター + セットボタン */}
            {isCompleted && !session.finished_at ? (
              <div className="text-sm font-medium mt-1" style={{ color: "var(--color-text)" }}>
                {ex.weight_setting ?? "—"} kg × {ex.reps} REP × {doneCount}set
              </div>
            ) : (
              <>
                {!session.finished_at ? (
                  <ExerciseWeightRepsEditor
                    ex={ex}
                    onSave={(seId, weight, reps) => quickEdit.mutate({ seId, weight, reps })}
                  />
                ) : (
                  <div className="mb-3 text-xs" style={{ color: "var(--color-text-muted)" }}>
                    {ex.weight_setting ?? "—"} kg × {ex.reps} reps
                    {ex.load_mode === "low" && " (低負荷)"}
                    {ex.bar_weight ? ` / バー ${ex.bar_weight}kg` : ""}
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {setNums.map((n) => (
                    <SetButton
                      key={n}
                      ex={ex}
                      setNum={n}
                      onToggle={(seId, setNum) => toggle.mutate({ seId, setNum })}
                    />
                  ))}
                </div>
              </>
            )}

            {ex.prev_weight != null && (
              <div className="mt-2 text-xs" style={{ color: "var(--color-text-muted)" }}>
                前回: {ex.prev_weight}kg × {ex.prev_reps}reps × {ex.prev_sets}セット
                {ex.prev_mode === "low" ? " (低負荷)" : ""}
              </div>
            )}
          </div>
        );
      })}

      {(!data.session.finished_at || editMode) && (
        <button
          onClick={() => setShowAddModal(true)}
          className="w-full py-3 rounded-[var(--radius-card)] font-bold text-sm min-h-[44px] mt-2"
          style={{
            background: "var(--color-surface-high)",
            color: "var(--color-text)",
            border: "1px dashed var(--color-border)",
          }}
        >
          ＋ 種目を追加
        </button>
      )}

      {data.session.finished_at ? (
        <Link
          href={`/sessions/${sessionId}/finish`}
          className="w-full py-3 rounded-[var(--radius-card)] font-bold text-sm min-h-[44px] mt-2 flex items-center justify-center"
          style={{ background: "var(--color-surface-high)", color: "var(--color-text-muted)" }}
        >
          結果を見る
        </Link>
      ) : (
        <button
          onClick={handleFinish}
          disabled={finishing}
          className="w-full py-3 rounded-[var(--radius-card)] font-bold text-sm min-h-[44px] mt-2"
          style={{
            background: "var(--color-accent)",
            color: "#000",
            opacity: finishing ? 0.7 : 1,
          }}
        >
          {finishing ? "完了中..." : "セッションを完了する"}
        </button>
      )}

      {showAddModal && (
        <AddExerciseModal
          sessionId={sessionId}
          onAdded={() => qc.invalidateQueries({ queryKey: ["session", sessionId] })}
          onClose={() => setShowAddModal(false)}
        />
      )}
    </div>
  );
}
