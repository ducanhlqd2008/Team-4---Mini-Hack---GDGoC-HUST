"use client";

import { useEffect, useState } from "react";
import ActivityList from "@/components/ActivityList";
import ResultPanel from "@/components/ResultPanel";
import { getActivities, getCriteria, optimize } from "@/lib/api";
import type { Activity, OptimizeResult } from "@/lib/types";

export default function Home() {
  const [activities, setActivities] = useState<Activity[] | null>(null);
  const [isPlaceholder, setIsPlaceholder] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [result, setResult] = useState<OptimizeResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getActivities(), getCriteria()])
      .then(([a, c]) => {
        setActivities(a);
        setIsPlaceholder(c.isPlaceholder);
      })
      .catch(() => setError("Không tải được dữ liệu. Kiểm tra máy chủ."));
  }, []);

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      setResult(await optimize([...selected]));
    } catch {
      setError("Xếp điểm thất bại. Thử lại.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-4">
      <h1 className="text-xl font-bold">Xếp điểm rèn luyện</h1>
      {isPlaceholder && <p className="text-sm">Dữ liệu tiêu chí mẫu</p>}
      {error && <p role="alert" className="text-red-800">{error}</p>}
      {result && activities && <ResultPanel result={result} activities={activities} />}
      <button
        onClick={run}
        disabled={busy || selected.size === 0}
        className="bg-red-800 px-4 py-2 text-white disabled:opacity-50"
      >
        {busy ? "Đang xếp..." : "Xếp điểm"}
      </button>
      {activities === null && !error ? (
        <p>Đang tải...</p>
      ) : (
        activities && <ActivityList activities={activities} selected={selected} onToggle={toggle} onClear={() => setSelected(new Set())} />
      )}
    </main>
  );
}
