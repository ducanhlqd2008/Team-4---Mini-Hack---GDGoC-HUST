"use client";

import { useEffect, useMemo, useState } from "react";
import { getSuggestions, optimize } from "@/lib/api";
import { groupLabel, nextGrade, upcomingDate } from "@/lib/rubric";
import type { Activity, OptimizeRequest, Rubric, Suggestion } from "@/lib/types";

// baseline: the total of the activities already done (the live result on the page), so it is not fetched again.
type Props = { active: boolean; request: OptimizeRequest; baseline: number; activities: Activity[]; rubric: Rubric };

export default function Suggestions({ active, request, baseline, activities, rubric }: Props) {
  const [items, setItems] = useState<Suggestion[] | null>(null);
  const [planned, setPlanned] = useState<Set<string>>(new Set());
  const [forecast, setForecast] = useState<{ total: number; grade?: string | null } | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState(false);
  const byId = useMemo(() => new Map(activities.map((a) => [a.id, a])), [activities]);
  const now = useMemo(() => new Date(), []);
  // Planned activities count as done for the forecast and for the next suggestions.
  const key = JSON.stringify({ ...request, activityIds: [...new Set([...request.activityIds, ...planned])].sort() });

  useEffect(() => {
    if (!active) return;
    let live = true;
    const req: OptimizeRequest = JSON.parse(key);
    (async () => {
      setBusy(true);
      setError(false);
      try {
        const [s, r] = await Promise.all([getSuggestions(req), optimize(req)]);
        if (!live) return;
        setItems(s);
        setForecast({ total: r.total, grade: r.grade });
      } catch {
        if (!live) return;
        setError(true);
        setItems(null);
        setForecast(null);
      } finally {
        if (live) setBusy(false);
      }
    })();
    return () => {
      live = false;
    };
  }, [active, key]);

  const togglePlanned = (id: string) =>
    setPlanned((cur) => {
      const next = new Set(cur);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const total = forecast?.total ?? baseline;
  const target = nextGrade(total, rubric);

  return (
    <section aria-labelledby="future-activities-title" className="space-y-5">
      <div className=" border-2 border-gray-900 bg-white p-4 shadow-[3px_3px_0_#1f2937] sm:p-5">
        <div className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#17864c]">
              Gợi ý nâng hạng{target ? ` ${target.name}` : ""}
            </p>
            <h2 id="future-activities-title" className="mt-1 text-lg font-semibold">Điểm rèn luyện dự kiến</h2>
            <p className="mt-1 max-w-xl text-sm leading-6 text-gray-600">
              {target
                ? `Cần thêm ${target.need} điểm để đạt loại ${target.name}. `
                : ""}
              Thêm hoạt động vào dự kiến để xem điểm sau khi hoàn thành và gợi ý tiếp theo.
            </p>
          </div>
          {forecast && (
            <div className="w-fit min-w-32 justify-self-start border-2 border-[#c9252c] bg-white px-3 py-2 text-right text-[#a91e24] sm:justify-self-end">
              <p className="text-xs text-gray-500">Điểm dự kiến</p>
              <p className="text-2xl font-black tabular-nums">
                {forecast.total}
                <span className="text-sm font-semibold"> / 100{forecast.grade ? ` (${forecast.grade})` : ""}</span>
              </p>
              <p className="text-xs text-gray-600">Điểm hiện tại {baseline}</p>
            </div>
          )}
        </div>
        {planned.size > 0 && forecast && (
          <p className="mt-3 border-t border-gray-100 pt-3 text-sm text-gray-600">
            Dự kiến {planned.size} hoạt động
            <span className="font-medium text-gray-900"> · Tăng {Math.max(0, Math.round((forecast.total - baseline) * 100) / 100)} điểm</span>
          </p>
        )}
      </div>

      {activities.every((a) => a.criteriaIds.length === 0) && (
        <p className=" border-2 border-amber-500 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
          Danh mục hiện chưa có tiêu chí cho hoạt động, nên chưa thể dự báo hoạt động nào sẽ tăng điểm.
        </p>
      )}
      {error && (
        <p role="alert" className=" border-2 border-red-800 bg-white px-4 py-3 text-sm text-red-900">
          Không tải được dự báo hoạt động. Kiểm tra kết nối máy chủ rồi thử lại.
        </p>
      )}

      {planned.size > 0 && (
        <div className=" border-2 border-gray-900 bg-white p-4 shadow-[3px_3px_0_#1f2937]">
          <h3 className="font-semibold">Danh sách dự kiến</h3>
          <ul className="mt-2 divide-y divide-gray-100">
            {[...planned].map((id) => (
              <li key={id} className="flex items-start justify-between gap-3 py-3">
                <span className="text-sm leading-5 text-gray-800">{byId.get(id)?.name ?? id}</span>
                <button
                  type="button"
                  onClick={() => togglePlanned(id)}
                  className="shrink-0 text-sm font-medium text-red-800 underline-offset-2 hover:underline"
                  aria-label={`Bỏ ${byId.get(id)?.name ?? id} khỏi danh sách dự kiến`}
                >
                  Bỏ
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-bold">Hoạt động có thể giúp tăng điểm</h3>
          <span className="text-xs text-gray-600">Điểm do bộ tối ưu tính</span>
        </div>
        {busy && <p className="mt-3 text-sm text-gray-500" role="status">Đang cập nhật hoạt động phù hợp…</p>}
        {!busy && items?.length === 0 && (
          <p className="mt-3 border-2 border-dashed border-gray-500 bg-white px-4 py-6 text-center text-sm leading-6 text-gray-600">
            Chưa có hoạt động đang mở làm tăng điểm với dữ liệu hiện tại.
          </p>
        )}
        {items && items.length > 0 && (
          <ul className="mt-3 space-y-2">
            {items.map((s) => {
              const isPlanned = planned.has(s.activityId);
              const a = byId.get(s.activityId);
              const due = a ? upcomingDate(a, now) : null;
              const info = [
                due && `Hạn ${due.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })}`,
                a?.location,
                s.criterionId && `Mục ${groupLabel(rubric, s.criterionId.split(".").slice(0, 2).join("."))}`,
                s.effort ? `Công sức ${s.effort}/5` : "Công sức: Chưa đánh giá",
              ].filter(Boolean);
              return (
                <li key={s.activityId} className={` border-2 border-gray-900 p-3 shadow-[3px_3px_0_#1f2937] ${isPlanned ? "bg-[#e2f3df]" : "bg-[#f6fde9]"}`}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold leading-5 text-gray-900" title={s.reason ?? undefined}>{a?.name ?? s.activityId}</p>
                      {info.length > 0 && <p className="mt-0.5 text-xs text-gray-600">{info.join(" · ")}</p>}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-sm font-black text-[#17864c] tabular-nums">+{s.gain}đ</span>
                      <button
                        type="button"
                        onClick={() => togglePlanned(s.activityId)}
                        className={` border-2 px-3 py-1.5 text-xs font-bold transition ${isPlanned ? "border-gray-700 bg-white text-gray-800 hover:bg-red-50" : "border-[#17864c] bg-[#17864c] text-white hover:bg-[#116d3c]"}`}
                        aria-pressed={isPlanned}
                      >
                        {isPlanned ? "Đã thêm" : "Thêm"}
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-3 text-xs leading-5 text-gray-500">
          Công sức do AI (Gemini) ước lượng, chỉ để tham khảo. Điểm và tiêu chí do thuật toán tính, không dùng AI. Tối đa 10 gợi ý.
        </p>
      </div>
    </section>
  );
}
