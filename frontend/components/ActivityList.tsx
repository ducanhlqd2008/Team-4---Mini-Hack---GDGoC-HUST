"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { fold } from "@/lib/search";
import type { Activity, Criterion } from "@/lib/types";

type Props = {
  activities: Activity[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  onClear: () => void;
  criteria: Criterion[];
  pins: Record<string, string>;
  onPin: (activityId: string, criterionId: string) => void;
};

const label = (c: Criterion) => `${c.id} · ${c.name.length > 60 ? `${c.name.slice(0, 60)}…` : c.name} (${c.points}đ)`;

export default function ActivityList({ activities, selected, onToggle, onClear, criteria, pins, onPin }: Props) {
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);
  const indexed = useMemo(() => activities.map((a) => [a, fold(`${a.name} ${a.location}`)] as const), [activities]);
  const shown = useMemo(() => {
    const q = fold(deferred.trim());
    return q ? indexed.filter(([, t]) => t.includes(q)).map(([a]) => a) : activities;
  }, [indexed, activities, deferred]);

  if (activities.length === 0) return <p>Chưa có hoạt động nào.</p>;
  return (
    <section className="space-y-2">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Tìm hoạt động"
        aria-label="Tìm hoạt động"
        className="w-full border px-3 py-2"
      />
      <p className="flex justify-between text-sm text-gray-600 tabular-nums">
        <span>Đã chọn {selected.size} / {activities.length}</span>
        {selected.size > 0 && (
          <button onClick={onClear} className="underline">Bỏ chọn tất cả</button>
        )}
      </p>
      {shown.length === 0 ? (
        <p>Không tìm thấy hoạt động.</p>
      ) : (
        <ul className="divide-y border-y">
          {shown.map((a) => (
            <li key={a.id}>
              <label className="flex gap-3 py-2">
                <input type="checkbox" checked={selected.has(a.id)} onChange={() => onToggle(a.id)} />
                <span className="min-w-0 break-words">
                  {a.name}
                  <span className="block text-sm text-gray-600">
                    {a.start?.slice(0, 10)} · {a.location}
                  </span>
                </span>
              </label>
              {selected.has(a.id) && (
                <div className="mb-2 ml-7 space-y-1 text-sm">
                  {a.eligibility === "unknown" && <p className="text-red-800">Chưa rõ tiêu chí: chọn tiêu chí để tính điểm.</p>}
                  <select
                    value={pins[a.id] ?? ""}
                    onChange={(e) => onPin(a.id, e.target.value)}
                    aria-label={`Tiêu chí cho ${a.name}`}
                    className="w-full border px-2 py-1"
                  >
                    <option value="">{a.eligibility === "unknown" ? "Chọn tiêu chí" : "Tự động (xếp tối ưu)"}</option>
                    {(a.eligibility === "unknown" ? criteria : criteria.filter((c) => a.criteriaIds.includes(c.id))).map((c) => (
                      <option key={c.id} value={c.id}>{label(c)}</option>
                    ))}
                  </select>
                  {a.unmappedCIds.length > 0 && (
                    <p className="text-gray-600">Mã tiêu chí ngoài khung điểm: {a.unmappedCIds.join(", ")}</p>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
