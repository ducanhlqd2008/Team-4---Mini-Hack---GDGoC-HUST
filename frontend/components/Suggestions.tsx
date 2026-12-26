"use client";

import { useEffect, useMemo, useState } from "react";
import { getSuggestions, optimize } from "@/lib/api";
import type { Activity, Suggestion } from "@/lib/types";

type Props = { active: boolean; selected: string[]; activities: Activity[] };

export default function Suggestions({ active, selected, activities }: Props) {
  const [items, setItems] = useState<Suggestion[] | null>(null);
  const [planned, setPlanned] = useState<Set<string>>(new Set());
  const [forecast, setForecast] = useState<{ total: number; unused: string[] } | null>(null);
  const [baselineTotal, setBaselineTotal] = useState<number | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState(false);
  const activityNames = useMemo(
    () => new Map(activities.map((activity) => [activity.id, activity.name])),
    [activities],
  );
  const requestIds = useMemo(
    () => [...new Set([...selected, ...planned])].sort(),
    [selected, planned],
  );
  const requestKey = JSON.stringify(requestIds);
  const selectedKey = JSON.stringify([...selected].sort());

  useEffect(() => {
    if (!active) return;
    let current = true;
    const ids: string[] = JSON.parse(requestKey);
    const baselineIds: string[] = JSON.parse(selectedKey);
    Promise.resolve().then(async () => {
      if (!current) return;
      setBusy(true);
      setError(false);
      try {
        const [suggestions, result, baseline] = await Promise.all([
          getSuggestions(ids),
          optimize(ids),
          optimize(baselineIds),
        ]);
        if (!current) return;
        setItems(suggestions);
        setForecast({ total: result.total, unused: result.unused });
        setBaselineTotal(baseline.total);
      } catch {
        if (!current) return;
        setError(true);
        setItems(null);
        setForecast(null);
        setBaselineTotal(null);
      } finally {
        if (current) setBusy(false);
      }
    });
    return () => {
      current = false;
    };
  }, [active, requestKey, selectedKey]);

  const togglePlanned = (id: string) => {
    setPlanned((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <section aria-labelledby="future-activities-title" className="space-y-5">
      <div className="rounded-md border-2 border-gray-900 bg-white p-4 shadow-[3px_3px_0_#1f2937] sm:p-5">
        <div className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-red-800">Bước tiếp theo</p>
            <h2 id="future-activities-title" className="mt-1 text-lg font-semibold">Hoạt động nên làm tiếp</h2>
            <p className="mt-1 max-w-xl text-sm leading-6 text-gray-600">
              Thêm hoạt động vào dự kiến để xem điểm sau khi hoàn thành và cập nhật gợi ý tiếp theo.
            </p>
          </div>
          {forecast && (
            <div className="w-fit min-w-32 justify-self-start rounded-md border-2 border-[#c9252c] bg-white px-3 py-2 text-right text-[#a91e24] sm:justify-self-end">
              <p className="text-xs text-gray-500">Điểm dự kiến</p>
              <p className="text-2xl font-black tabular-nums">{forecast.total}<span className="text-sm font-semibold"> / 100</span></p>
              {baselineTotal !== null && (
                <p className="text-xs text-gray-600">Điểm hiện tại {baselineTotal}</p>
              )}
            </div>
          )}
        </div>
        {planned.size > 0 && (
          <p className="mt-3 border-t border-gray-100 pt-3 text-sm text-gray-600">
            Dự kiến {planned.size} hoạt động
            {forecast && baselineTotal !== null && (
              <span className="font-medium text-gray-900"> · Tăng {Math.max(0, forecast.total - baselineTotal)} điểm</span>
            )}
          </p>
        )}
      </div>

      {activities.every((activity) => activity.options.length === 0) && (
        <p className="rounded-md border-2 border-amber-500 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
          Danh mục hiện chưa có tiêu chí và điểm cho hoạt động. Vì vậy hệ thống chưa thể dự báo hoạt động nào sẽ tăng điểm.
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-md border-2 border-red-800 bg-white px-4 py-3 text-sm text-red-900">
          Không tải được dự báo hoạt động. Kiểm tra kết nối máy chủ rồi thử lại.
        </p>
      )}

      {planned.size > 0 && (
        <div className="rounded-md border-2 border-gray-900 bg-white p-4 shadow-[3px_3px_0_#1f2937]">
          <h3 className="font-semibold">Danh sách dự kiến</h3>
          <ul className="mt-2 divide-y divide-gray-100">
            {[...planned].map((id) => (
              <li key={id} className="flex items-start justify-between gap-3 py-3">
                <span className="text-sm leading-5 text-gray-800">{activityNames.get(id) ?? id}</span>
                <button
                  type="button"
                  onClick={() => togglePlanned(id)}
                  className="shrink-0 text-sm font-medium text-red-800 underline-offset-2 hover:underline"
                  aria-label={`Bỏ ${activityNames.get(id) ?? id} khỏi danh sách dự kiến`}
                >
                  Bỏ
                </button>
              </li>
            ))}
          </ul>
          {forecast?.unused.length ? (
            <p className="mt-2 border-t border-gray-100 pt-3 text-xs leading-5 text-gray-500">
              {forecast.unused.length} hoạt động dự kiến chưa được xếp vào tiêu chí.
            </p>
          ) : null}
        </div>
      )}

      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-bold">Hoạt động có thể giúp tăng điểm</h3>
          <span className="text-xs text-gray-600">Điểm do bộ tối ưu tính</span>
        </div>
        {busy && <p className="mt-3 text-sm text-gray-500" role="status">Đang cập nhật hoạt động phù hợp…</p>}
        {!busy && items?.length === 0 && (
          <p className="mt-3 rounded-md border-2 border-dashed border-gray-500 bg-white px-4 py-6 text-center text-sm leading-6 text-gray-600">
            Chưa có hoạt động đang mở làm tăng điểm với dữ liệu hiện tại.
          </p>
        )}
        {items && items.length > 0 && (
          <ul className="mt-3 space-y-2">
            {items.map((suggestion) => {
              const activityName = activityNames.get(suggestion.activityId) ?? suggestion.activityId;
              const isPlanned = planned.has(suggestion.activityId);
              return (
                <li key={suggestion.activityId} className={`rounded-md border-2 border-[#17864c] p-3 shadow-[2px_2px_0_#1f2937] ${isPlanned ? "bg-[#e2f3df]" : "bg-[#f0f9ed]"}`}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold leading-5 text-gray-900">{activityName}</p>
                      {suggestion.reason && <p className="mt-1 text-xs leading-5 text-gray-600">{suggestion.reason}</p>}
                      <p className="mt-1 text-xs text-gray-600">
                        Công sức: {suggestion.effort ? `${suggestion.effort}/5 (AI)` : "Chưa đánh giá"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-sm font-black text-[#17864c] tabular-nums">+{suggestion.gain}</span>
                      <button
                        type="button"
                        onClick={() => togglePlanned(suggestion.activityId)}
                        className={`rounded-full border-2 px-3 py-1.5 text-xs font-bold transition ${isPlanned ? "border-gray-700 bg-white text-gray-800 hover:bg-red-50" : "border-[#17864c] bg-[#17864c] text-white hover:bg-[#116d3c]"}`}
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
          Ước lượng công sức do AI tham khảo; điểm và tiêu chí do bộ tối ưu tính. Tối đa 10 gợi ý phù hợp được hiển thị.
        </p>
      </div>
    </section>
  );
}
