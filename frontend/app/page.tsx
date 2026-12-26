"use client";

import { useEffect, useMemo, useState } from "react";
import ActivityList from "@/components/ActivityList";
import ManualCriteria from "@/components/ManualCriteria";
import ResultPanel from "@/components/ResultPanel";
import Suggestions from "@/components/Suggestions";
import { getActivities, getCriteria, getStudent, optimize } from "@/lib/api";
import { allCriteria, buildRequest, categoryIndex, tabLabel, toggleManual } from "@/lib/rubric";
import type { Activity, OptimizeResult, Rubric, Student } from "@/lib/types";

type Step = 1 | 2 | 3;
const STAGES = [
  [1, "Hoạt động"],
  [2, "Tổng điểm"],
  [3, "Tương lai"],
] as const;

export default function Home() {
  const [activities, setActivities] = useState<Activity[] | null>(null);
  const [rubric, setRubric] = useState<Rubric | null>(null);
  const [student, setStudent] = useState<Student | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pins, setPins] = useState<Record<string, string>>({});
  const [manual, setManual] = useState<Set<string>>(new Set());
  const [category, setCategory] = useState<string | null>(null);
  const [result, setResult] = useState<OptimizeResult | null>(null);
  const [step, setStep] = useState<Step>(1);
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

  const criteria = useMemo(() => (rubric ? allCriteria(rubric) : []), [rubric]);
  const categoryOf = useMemo(() => (rubric ? categoryIndex(rubric) : new Map()), [rubric]);
  const request = buildRequest(selected, pins, manual);
  const requestKey = JSON.stringify(request);

  // Live total ("Tạm tính"): re-optimize shortly after each change.
  useEffect(() => {
    if (!rubric) return;
    let live = true;
    const t = setTimeout(() => {
      optimize(JSON.parse(requestKey))
        .then((r) => {
          if (!live) return;
          setResult(r);
          setError(null);
        })
        .catch(() => {
          if (live) setError("Xếp điểm thất bại. Thử lại.");
        });
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [rubric, requestKey]);

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const goTo = (next: Step) => {
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const total = result?.total ?? 0;
  const badge = result ? `${total}/100${result.grade ? ` • ${result.grade}` : ""}` : "—/100";
  const count = selected.size + manual.size;
  const tabCat = result?.categories.find((c) => c.id === category);

  return (
    <div className="winter-page min-h-screen">
      <header className="mx-auto max-w-6xl rounded-b-[28px] bg-[#d62830] text-white shadow-[0_4px_0_#8f1d23]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-32 leading-tight">
            <span className="block text-base font-bold tracking-wide">NOEL-DRL</span>
            <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-[0.14em] text-white/80">Công cụ sinh viên</span>
          </div>
          <nav aria-label="Các bước" className="order-3 flex w-full justify-center gap-1 sm:order-2 sm:w-auto">
            {STAGES.map(([n, text]) => {
              const disabled = n > 1 && result === null;
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => !disabled && goTo(n)}
                  disabled={disabled}
                  aria-current={step === n ? "step" : undefined}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition sm:px-4 sm:text-sm ${
                    step === n ? "bg-white text-[#b91f29]" : disabled ? "cursor-not-allowed text-white/45" : "text-white/90 hover:bg-white/15"
                  }`}
                >
                  {text}
                </button>
              );
            })}
          </nav>
          <div className="order-2 rounded-full border border-white/50 bg-white px-3 py-1.5 text-xs font-bold text-[#b91f29] tabular-nums sm:order-3 sm:text-sm">{badge}</div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 pb-32 sm:px-6 sm:py-8 sm:pb-36">
        {error && (
          <p role="alert" className="rounded-lg border-2 border-red-800 bg-white px-4 py-3 text-sm text-red-900">{error}</p>
        )}
        {activities === null && !error && (
          <div role="status" className="rounded-lg border-2 border-gray-900 bg-white px-5 py-8 text-sm text-gray-600 shadow-[4px_4px_0_#1f2937]">
            Đang tải hoạt động…
          </div>
        )}

        {activities && rubric && step === 1 && (
          <section aria-labelledby="selection-heading" className="space-y-5">
            <div>
              <p className="w-fit bg-[#17864c] px-2 py-1 text-xs font-bold text-white">★ Mùa Noel 2026 • Điểm rèn luyện kỳ {rubric.semester} ★</p>
              <h1 id="selection-heading" className="mt-2 max-w-3xl text-3xl font-black leading-tight text-[#17864c] sm:text-4xl">
                Tích chọn hoạt động bạn đã làm.
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-700">
                Hệ thống ghép từng hoạt động vào tiêu chí phù hợp nhất, không trùng tiêu chí và không vượt trần.
                {student && ` Dữ liệu mẫu: ${student.name}.`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc theo mục">
              {[null, ...rubric.categories.map((c) => c.id)].map((id) => {
                const r = id ? result?.categories.find((c) => c.id === id) : undefined;
                return (
                  <button
                    key={id ?? "all"}
                    type="button"
                    onClick={() => setCategory(id)}
                    aria-pressed={category === id}
                    title={id ? rubric.categories.find((c) => c.id === id)?.name : undefined}
                    className={`border-2 border-gray-900 px-3 py-1.5 text-xs font-bold shadow-[2px_2px_0_#1f2937] transition ${
                      category === id ? "bg-[#d62830] text-white" : "bg-white text-gray-900 hover:bg-red-50"
                    }`}
                  >
                    {id ? tabLabel(rubric, id) : "Tất cả"}
                    {r && <span className="ml-1 font-medium tabular-nums">{r.earned}/{r.max}</span>}
                  </button>
                );
              })}
            </div>
            {tabCat && (
              <p className="text-sm font-semibold text-gray-900">
                {tabCat.name} · <span className="tabular-nums">{tabCat.earned}/{tabCat.max}đ</span>
                {tabCat.earned >= tabCat.max && (
                  <span className="block text-xs font-medium text-red-800">
                    Trần: đã đủ {tabCat.earned}/{tabCat.max}đ — tích thêm sẽ không cộng dồn.
                  </span>
                )}
              </p>
            )}
            <div className="rounded-lg border-2 border-gray-900 bg-white/95 p-4 shadow-[5px_5px_0_#1f2937] sm:p-5">
              <ActivityList
                activities={activities}
                selected={selected}
                onToggle={toggle}
                onClear={() => setSelected(new Set())}
                criteria={criteria}
                categoryOf={categoryOf}
                category={category}
                pins={pins}
                onPin={(id, cid) => setPins((p) => ({ ...p, [id]: cid }))}
              />
            </div>
            <ManualCriteria rubric={rubric} marked={manual} onToggle={(id) => setManual((m) => toggleManual(m, id, rubric))} category={category} />
          </section>
        )}

        {result && activities && step === 2 && (
          <section aria-labelledby="result-heading" className="space-y-5 rounded-lg border-2 border-gray-900 bg-white/95 p-4 shadow-[5px_5px_0_#1f2937] sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-gray-200 pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#a91e24]">Bảng tổng kết NOEL-DRL</p>
                <h1 id="result-heading" className="mt-1 text-2xl font-black text-[#17864c] sm:text-3xl">Tổng điểm rèn luyện tối ưu</h1>
              </div>
              <p className="border-2 border-gray-900 bg-[#fff8ed] px-3 py-2 text-2xl font-black text-[#a91e24] shadow-[3px_3px_0_#1f2937] tabular-nums sm:text-3xl">
                {result.total} / 100đ{result.grade ? ` (${result.grade})` : ""}
              </p>
            </div>
            <ResultPanel result={result} activities={activities} criteria={criteria} before={student?.ownTotal ?? null} />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => goTo(1)}
                className="border-2 border-gray-900 bg-[#17864c] px-4 py-2 text-sm font-bold text-white shadow-[3px_3px_0_#1f2937] transition hover:bg-[#116d3c]"
              >
                ← Quay lại tích chọn
              </button>
            </div>
          </section>
        )}

        {result && activities && rubric && (
          <section aria-labelledby="future-activities-title" className={step === 3 ? "rounded-lg border-2 border-gray-900 bg-white/95 p-4 shadow-[5px_5px_0_#1f2937] sm:p-6" : "hidden"} aria-hidden={step !== 3}>
            <Suggestions active={step === 3} request={request} baseline={result.total} activities={activities} rubric={rubric} />
          </section>
        )}
      </main>

      {activities && (
        <div className="workflow-bar">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 rounded-lg border-2 border-gray-900 bg-[#d62830] px-4 py-3 text-white shadow-[4px_4px_0_#1f2937]">
            <p className="min-w-0 text-sm font-semibold leading-5 sm:text-base">
              Đã chọn {count} mục • Tạm tính {total}/100đ
            </p>
            <button
              type="button"
              onClick={() => goTo(step === 2 ? 3 : 2)}
              disabled={result === null}
              className="shrink-0 rounded-full border-2 border-gray-900 bg-[#159650] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#11763e] disabled:cursor-wait disabled:opacity-60 sm:px-5 sm:text-sm"
            >
              {step === 2 ? "Hoạt động tiếp →" : "Xem tổng điểm →"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
