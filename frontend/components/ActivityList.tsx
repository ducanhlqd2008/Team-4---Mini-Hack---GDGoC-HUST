"use client";

import { Fragment, useDeferredValue, useMemo, useState } from "react";
import { activityCategories, maxPoints } from "@/lib/rubric";
import { fold } from "@/lib/search";
import type { Activity, Category, Criterion } from "@/lib/types";

const PAGE_SIZE = 10;

type Props = {
  activities: Activity[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  onClear: () => void;
  criteria: Criterion[];
  categoryOf: Map<string, Category>;
  category: string | null; // tab filter: null = all
  pins: Record<string, string>;
  onPin: (activityId: string, criterionId: string) => void;
};

const label = (c: Criterion) => `${c.id} · ${c.name.length > 60 ? `${c.name.slice(0, 60)}…` : c.name} (${c.points}đ)`;

export default function ActivityList({ activities, selected, onToggle, onClear, criteria, categoryOf, category, pins, onPin }: Props) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "selected" | "unselected">("all");
  const [page, setPage] = useState(0);
  const deferred = useDeferredValue(query);
  const indexed = useMemo(
    () => activities.map((a) => [a, fold(`${a.name} ${a.location}`), activityCategories(a, categoryOf)] as const),
    [activities, categoryOf],
  );
  const shown = useMemo(() => {
    const q = fold(deferred.trim());
    return indexed
      .filter(([a, text, cats]) => {
        if (q && !text.includes(q)) return false;
        if (category && !cats.has(category)) return false;
        if (filter === "selected") return selected.has(a.id);
        if (filter === "unselected") return !selected.has(a.id);
        return true;
      })
      .map(([a]) => a);
  }, [indexed, deferred, category, filter, selected]);
  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const current = Math.min(page, pageCount - 1); // the list can shrink (filters, unticking in "Đã chọn")
  const pageNumbers = Array.from({ length: pageCount }, (_, i) => i).filter(
    (i) => i === 0 || i === pageCount - 1 || Math.abs(i - current) <= 1,
  );
  const pageItems = shown.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);

  if (activities.length === 0) return <p>Chưa có hoạt động nào.</p>;
  return (
    <section aria-labelledby="activity-list-title" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="activity-list-title" className="text-lg font-semibold">Hoạt động đã tham gia</h2>
          <p className="mt-1 text-sm text-gray-600">Danh mục hoạt động iCTSV, mỗi trang {PAGE_SIZE} hoạt động.</p>
        </div>
        <p className="text-sm font-medium tabular-nums text-gray-600">
          {selected.size} đã chọn <span className="font-normal">/ {activities.length}</span>
        </p>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc hoạt động">
        {([
          ["all", "Tất cả"],
          ["selected", "Đã chọn"],
          ["unselected", "Chưa chọn"],
        ] as const).map(([value, text]) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              setFilter(value);
              setPage(0);
            }}
            aria-pressed={filter === value}
            className={`rounded-full border-2 px-3 py-1.5 text-xs font-semibold transition ${
              filter === value ? "border-[#c9252c] bg-[#c9252c] text-white" : "border-gray-900 bg-white text-gray-800 hover:bg-red-50"
            }`}
          >
            {text}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(0);
          }}
          placeholder="Tìm tên hoạt động hoặc địa điểm"
          aria-label="Tìm hoạt động"
          className="min-w-0 flex-1 rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-red-800 focus:ring-2 focus:ring-red-800/15"
        />
        {selected.size > 0 && (
          <button
            type="button"
            onClick={() => {
              onClear();
              setFilter("all");
              setPage(0);
            }}
            className="shrink-0 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 transition hover:border-red-800 hover:text-red-800"
          >
            Bỏ chọn
          </button>
        )}
      </div>
      <p className="text-xs text-gray-500" aria-live="polite">
        Hiển thị {shown.length} / {activities.length} hoạt động
      </p>
      {shown.length === 0 ? (
        <p className="rounded-lg border-2 border-dashed border-gray-500 px-4 py-8 text-center text-sm text-gray-600">
          Không tìm thấy hoạt động phù hợp.
        </p>
      ) : (
        <>
          <ul className="grid gap-2 sm:grid-cols-2">
            {pageItems.map((a) => {
              const on = selected.has(a.id);
              const points = maxPoints(a, criteria);
              return (
                <li key={a.id} className={`rounded-lg border-2 p-3 shadow-[3px_3px_0_#1f2937] transition ${on ? "border-[#c9252c] bg-[#fff0f0]" : "border-gray-900 bg-white hover:bg-[#f8fbff]"}`}>
                  <label className="flex cursor-pointer gap-3">
                    <input type="checkbox" checked={on} onChange={() => onToggle(a.id)} className="mt-1 size-4 shrink-0 accent-[#c9252c]" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium leading-5 text-gray-900">{a.name}</span>
                      <span className="mt-1 block text-xs leading-5 text-gray-500">
                        {[a.start?.slice(0, 10), a.location].filter(Boolean).join(" · ") || "Chưa có thông tin thời gian, địa điểm"}
                      </span>
                    </span>
                    {points > 0 && <span className="shrink-0 text-xs font-bold tabular-nums text-gray-900">+{points}đ</span>}
                  </label>
                  {on && (
                    <div className="mt-2 space-y-1 pl-7 text-xs">
                      {a.eligibility === "unknown" && <p className="text-red-800">Chưa rõ tiêu chí: chọn tiêu chí để tính điểm.</p>}
                      <select
                        value={pins[a.id] ?? ""}
                        onChange={(e) => onPin(a.id, e.target.value)}
                        aria-label={`Tiêu chí cho ${a.name}`}
                        className="w-full rounded-md border border-gray-300 bg-white px-2 py-1"
                      >
                        <option value="">{a.eligibility === "unknown" ? "Chọn tiêu chí" : "Tự động (xếp tối ưu)"}</option>
                        {(a.eligibility === "unknown" ? criteria : criteria.filter((c) => a.criteriaIds.includes(c.id))).map((c) => (
                          <option key={c.id} value={c.id}>{label(c)}</option>
                        ))}
                      </select>
                      {a.unmappedCIds.length > 0 && <p className="text-gray-600">Mã tiêu chí ngoài khung điểm: {a.unmappedCIds.join(", ")}</p>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {pageCount > 1 && (
            <nav aria-label="Trang hoạt động" className="flex flex-wrap items-center justify-center gap-1 pt-2">
              <button
                type="button"
                onClick={() => setPage(Math.max(0, current - 1))}
                disabled={current === 0}
                className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 transition hover:border-red-800 hover:text-red-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Trước
              </button>
              {pageNumbers.map((n, i) => (
                <Fragment key={n}>
                  {i > 0 && n - pageNumbers[i - 1] > 1 && <span className="px-1 text-sm text-gray-500" aria-hidden="true">…</span>}
                  <button
                    type="button"
                    onClick={() => setPage(n)}
                    aria-label={`Trang ${n + 1}`}
                    aria-current={current === n ? "page" : undefined}
                    className={`min-w-9 rounded-md border px-3 py-2 text-sm tabular-nums transition ${current === n ? "border-red-800 bg-red-800 text-white" : "border-gray-300 text-gray-700 hover:border-red-800 hover:text-red-800"}`}
                  >
                    {n + 1}
                  </button>
                </Fragment>
              ))}
              <button
                type="button"
                onClick={() => setPage(Math.min(pageCount - 1, current + 1))}
                disabled={current === pageCount - 1}
                className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 transition hover:border-red-800 hover:text-red-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Sau
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
