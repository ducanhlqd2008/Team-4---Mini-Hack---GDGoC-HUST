"use client";

import { Fragment, useDeferredValue, useMemo, useState } from "react";
import { fold } from "@/lib/search";
import type { Activity } from "@/lib/types";

const PAGE_SIZE = 10;

type Props = {
  activities: Activity[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  onClear: () => void;
};

export default function ActivityList({ activities, selected, onToggle, onClear }: Props) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "selected" | "unselected">("all");
  const [page, setPage] = useState(0);
  const deferred = useDeferredValue(query);
  const indexed = useMemo(() => activities.map((a) => [a, fold(`${a.name} ${a.location}`)] as const), [activities]);
  const shown = useMemo(() => {
    const q = fold(deferred.trim());
    return indexed
      .filter(([activity, text]) => {
        const matchesQuery = !q || text.includes(q);
        const matchesFilter = filter === "all"
          || (filter === "selected" && selected.has(activity.id))
          || (filter === "unselected" && !selected.has(activity.id));
        return matchesQuery && matchesFilter;
      })
      .map(([activity]) => activity);
  }, [indexed, deferred, filter, selected]);
  const pageCount = Math.ceil(shown.length / PAGE_SIZE);
  const pageNumbers = Array.from({ length: pageCount }, (_, index) => index).filter(
    (index) => index === 0 || index === pageCount - 1 || Math.abs(index - page) <= 1,
  );
  const pageItems = shown.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  if (activities.length === 0) return <p>Chưa có hoạt động nào.</p>;
  return (
    <section aria-labelledby="activity-list-title" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="activity-list-title" className="text-lg font-semibold">Hoạt động đã tham gia</h2>
          <p className="mt-1 text-sm text-gray-600">Chọn tối đa 10 hoạt động mỗi trang trong danh mục iCTSV.</p>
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
        ] as const).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              setFilter(value);
              setPage(0);
            }}
            aria-pressed={filter === value}
            className={`rounded-full border-2 px-3 py-1.5 text-xs font-semibold transition ${
              filter === value
                ? "border-[#c9252c] bg-[#c9252c] text-white"
                : "border-gray-900 bg-white text-gray-800 hover:bg-red-50"
            }`}
          >
            {label}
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
            {pageItems.map((a) => (
              <li key={a.id}>
                <label className={`flex h-full cursor-pointer gap-3 rounded-lg border-2 p-3 shadow-[3px_3px_0_#1f2937] transition ${selected.has(a.id) ? "border-[#c9252c] bg-[#fff0f0]" : "border-gray-900 bg-white hover:bg-[#f8fbff]"}`}>
                  <input
                    type="checkbox"
                    checked={selected.has(a.id)}
                    onChange={() => {
                      onToggle(a.id);
                      setPage(0);
                    }}
                    className="mt-1 size-4 shrink-0 accent-[#c9252c]"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium leading-5 text-gray-900">{a.name}</span>
                    <span className="mt-1 block text-xs leading-5 text-gray-500">
                      {[a.start?.slice(0, 10), a.location].filter(Boolean).join(" · ") || "Chưa có thông tin thời gian, địa điểm"}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {pageCount > 1 && (
            <nav aria-label="Trang hoạt động" className="flex flex-wrap items-center justify-center gap-1 pt-2">
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(0, current - 1))}
                disabled={page === 0}
                className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 transition hover:border-red-800 hover:text-red-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Trước
              </button>
              {pageNumbers.map((pageNumber, index) => (
                <Fragment key={pageNumber}>
                  {index > 0 && pageNumber - pageNumbers[index - 1] > 1 && (
                    <span className="px-1 text-sm text-gray-500" aria-hidden="true">…</span>
                  )}
                  <button
                    type="button"
                    onClick={() => setPage(pageNumber)}
                    aria-label={`Trang ${pageNumber + 1}`}
                    aria-current={page === pageNumber ? "page" : undefined}
                    className={`min-w-9 rounded-md border px-3 py-2 text-sm tabular-nums transition ${page === pageNumber ? "border-red-800 bg-red-800 text-white" : "border-gray-300 text-gray-700 hover:border-red-800 hover:text-red-800"}`}
                  >
                    {pageNumber + 1}
                  </button>
                </Fragment>
              ))}
              <button
                type="button"
                onClick={() => setPage((current) => Math.min(pageCount - 1, current + 1))}
                disabled={page === pageCount - 1}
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
