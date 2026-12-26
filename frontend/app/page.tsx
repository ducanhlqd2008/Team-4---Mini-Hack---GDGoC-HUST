"use client";

import { useEffect, useState } from "react";
import ActivityList from "@/components/ActivityList";
import ManualCriteria from "@/components/ManualCriteria";
import ResultPanel from "@/components/ResultPanel";
import Suggestions from "@/components/Suggestions";
import { getActivities, getCriteria, getStudent, optimize } from "@/lib/api";
import { allCriteria, buildRequest } from "@/lib/rubric";
import type { Activity, OptimizeResult, Rubric, Student } from "@/lib/types";

export default function Home() {
  const [activities, setActivities] = useState<Activity[] | null>(null);
  const [rubric, setRubric] = useState<Rubric | null>(null);
  const [pins, setPins] = useState<Record<string, string>>({});
  const [manual, setManual] = useState<Set<string>>(new Set());
  const [student, setStudent] = useState<Student | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [result, setResult] = useState<OptimizeResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getActivities(), getCriteria(), getStudent()])
      .then(([a, c, st]) => {
        setActivities(a);
        setRubric(c);
        setStudent(st);
        setSelected(new Set(st.completedActivityIds));
      })
      .catch(() => setError("Không tải được dữ liệu. Kiểm tra máy chủ."));
  }, []);

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const toggleManual = (id: string) =>
    setManual((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const criteria = rubric ? allCriteria(rubric) : [];
  const request = buildRequest(selected, pins, manual);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      setResult(await optimize(request));
    } catch {
      setError("Xếp điểm thất bại. Thử lại.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-4">
      <h1 className="text-xl font-bold">Xếp điểm rèn luyện</h1>
      {student && <p className="text-sm text-gray-600">{student.name}</p>}
      {rubric && <p className="text-sm text-gray-600">Khung điểm rèn luyện kỳ {rubric.semester}</p>}
      {error && <p role="alert" className="text-red-800">{error}</p>}
      {result && activities && <ResultPanel result={result} activities={activities} criteria={criteria} before={student?.ownTotal ?? null} />}
      {result && activities && <Suggestions request={request} activities={activities} />}
      <button
        onClick={run}
        disabled={busy || (selected.size === 0 && manual.size === 0)}
        className="w-full bg-red-800 px-4 py-3 text-white disabled:opacity-50 sm:w-auto"
      >
        {busy ? "Đang xếp..." : "Xếp điểm"}
      </button>
      {rubric && <ManualCriteria rubric={rubric} marked={manual} onToggle={toggleManual} />}
      {activities === null && !error ? (
        <p>Đang tải...</p>
      ) : (
        activities && (
          <ActivityList
            activities={activities}
            selected={selected}
            onToggle={toggle}
            onClear={() => setSelected(new Set())}
            criteria={criteria}
            pins={pins}
            onPin={(id, criterionId) => setPins((p) => ({ ...p, [id]: criterionId }))}
          />
        )
      )}
    </main>
  );
}
