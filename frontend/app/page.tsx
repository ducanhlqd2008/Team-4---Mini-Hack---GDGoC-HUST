"use client";

import { useEffect, useState } from "react";
import ActivityList from "@/components/ActivityList";
import ResultPanel from "@/components/ResultPanel";
import Suggestions from "@/components/Suggestions";
import { getActivities, getCriteria, getStudent, optimize } from "@/lib/api";
import type { Activity, Criterion, OptimizeResult } from "@/lib/types";

export default function Home() {
  const [activities, setActivities] = useState<Activity[] | null>(null);
  const [isPlaceholder, setIsPlaceholder] = useState(false);
  const [criteria, setCriteria] = useState<Criterion[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [result, setResult] = useState<OptimizeResult | null>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getActivities(), getCriteria(), getStudent()])
      .then(([a, c, st]) => {
        setActivities(a);
        setCriteria(c.criteria);
        setIsPlaceholder(c.isPlaceholder);
        setSelected(new Set(st.completedActivityIds));
      })
      .catch(() => setError("Không tải được dữ liệu. Kiểm tra máy chủ."));
  }, []);

  const toggle = (id: string) => {
    setSelected((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });
    setResult(null);
    setStep(1);
  };

  const clearSelection = () => {
    setSelected(new Set());
    setResult(null);
    setStep(1);
  };

  const goToStep = (next: 1 | 2 | 3) => {
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      setResult(await optimize([...selected]));
      goToStep(2);
    } catch {
      setError("Xếp điểm thất bại. Thử lại.");
    } finally {
      setBusy(false);
    }
  };

  const stages = [
    [1, "Hoạt động"],
    [2, "Tổng điểm"],
    [3, "Tương lai"],
  ] as const;

  return (
    <div className="winter-page min-h-screen">
      <header className="mx-auto max-w-6xl rounded-b-[28px] bg-[#d62830] text-white shadow-[0_4px_0_#8f1d23]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-32 leading-tight">
            <span className="block text-base font-bold tracking-wide">NOEL-DRL</span>
            <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-[0.14em] text-white/80">Công cụ sinh viên</span>
          </div>
          <nav aria-label="Các bước" className="order-3 flex w-full justify-center gap-1 sm:order-2 sm:w-auto">
            {stages.map(([number, label]) => {
              const disabled = number > 1 && result === null;
              return (
                <button
                  key={number}
                  type="button"
                  onClick={() => !disabled && goToStep(number)}
                  disabled={disabled}
                  aria-current={step === number ? "step" : undefined}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition sm:px-4 sm:text-sm ${
                    step === number
                      ? "bg-white text-[#b91f29]"
                      : disabled
                        ? "cursor-not-allowed text-white/45"
                        : "text-white/90 hover:bg-white/15"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>
          <div className="rounded-full border border-white/50 bg-white px-3 py-1.5 text-xs font-bold text-[#b91f29] tabular-nums sm:text-sm">
            {result ? `${result.total}/100` : "—/100"}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 pb-32 sm:px-6 sm:py-8 sm:pb-36">
        {isPlaceholder && (
          <p role="status" className="rounded-lg border border-amber-400 bg-amber-50/95 px-4 py-3 text-sm leading-6 text-amber-950 shadow-sm">
            Khung tiêu chí hiện là dữ liệu mẫu; điểm hiển thị chỉ để kiểm tra luồng, chưa phải kết quả chính thức.
          </p>
        )}
        {error && (
          <p role="alert" className="rounded-lg border-2 border-red-800 bg-white px-4 py-3 text-sm text-red-900">
            {error}
          </p>
        )}

        {activities === null && !error && (
          <div role="status" className="rounded-lg border-2 border-gray-900 bg-white px-5 py-8 text-sm text-gray-600 shadow-[4px_4px_0_#1f2937]">
            Đang tải hoạt động…
          </div>
        )}

        {activities && step === 1 && (
          <section aria-labelledby="selection-heading" className="space-y-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#a91e24]">01 · Hoạt động</p>
              <h1 id="selection-heading" className="mt-2 max-w-3xl text-3xl font-black leading-tight text-[#17864c] sm:text-4xl">
                Tích chọn hoạt động bạn đã làm.
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-700">
                Chọn hoạt động đã hoàn thành. Hệ thống sẽ ghép từng hoạt động vào tiêu chí phù hợp nhất.
              </p>
            </div>
            <div className="rounded-lg border-2 border-gray-900 bg-white/95 p-4 shadow-[5px_5px_0_#1f2937] sm:p-5">
              <ActivityList
                activities={activities}
                selected={selected}
                onToggle={toggle}
                onClear={clearSelection}
              />
            </div>
          </section>
        )}

        {result && activities && step === 2 && (
          <section aria-labelledby="result-heading" className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#a91e24]">02 · Tổng điểm</p>
                <h1 id="result-heading" className="mt-2 text-3xl font-black text-[#17864c] sm:text-4xl">Tổng điểm rèn luyện dự kiến</h1>
              </div>
              <div className="rounded-md border-2 border-[#a91e24] bg-white px-3 py-2 text-lg font-black text-[#a91e24] tabular-nums">
                {result.total} / 100
              </div>
            </div>
            <div className="rounded-lg border-2 border-gray-900 bg-white/95 p-4 shadow-[5px_5px_0_#1f2937] sm:p-5">
              <ResultPanel result={result} activities={activities} criteria={criteria} />
            </div>
            <button
              type="button"
              onClick={() => goToStep(1)}
              className="rounded-full border-2 border-gray-900 bg-white px-4 py-2 text-sm font-semibold text-gray-900 shadow-[2px_2px_0_#1f2937] transition hover:bg-red-50"
            >
              ← Sửa lựa chọn
            </button>
          </section>
        )}

        {result && activities && (
          <section
            aria-labelledby="future-heading"
            className={step === 3 ? "space-y-5" : "hidden"}
            aria-hidden={step !== 3}
          >
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#a91e24]">03 · Tương lai</p>
              <h1 id="future-heading" className="mt-2 text-3xl font-black text-[#17864c] sm:text-4xl">
                Điểm rèn luyện dự kiến
              </h1>
            </div>
            <div className="rounded-lg border-2 border-gray-900 bg-white/95 p-4 shadow-[5px_5px_0_#1f2937] sm:p-5">
              <Suggestions active={step === 3} selected={[...selected]} activities={activities} />
            </div>
          </section>
        )}
      </main>

      {activities && (
        <div className="workflow-bar">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 rounded-lg border-2 border-gray-900 bg-[#d62830] px-4 py-3 text-white shadow-[4px_4px_0_#1f2937]">
            <p className="min-w-0 text-sm font-semibold leading-5 sm:text-base">
              {step === 1
                ? `Đã chọn ${selected.size} mục`
                : `Đã chọn ${selected.size} mục · Tạm tính ${result?.total ?? 0}/100`}
            </p>
            <button
              type="button"
              onClick={step === 1 ? run : () => goToStep(step === 2 ? 3 : 2)}
              disabled={step === 1 && busy}
              className="shrink-0 rounded-full bg-[#159650] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#11763e] disabled:cursor-wait disabled:opacity-60 sm:px-5 sm:text-sm"
            >
              {step === 1
                ? busy ? "Đang xếp…" : "Xem tổng điểm →"
                : step === 2 ? "Hoạt động tiếp →" : "Xem tổng điểm →"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
