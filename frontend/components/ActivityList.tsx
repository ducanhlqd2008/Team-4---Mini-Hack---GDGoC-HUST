"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { fold } from "@/lib/search";
import type { Activity } from "@/lib/types";

type Props = {
  activities: Activity[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  onClear: () => void;
};

export default function ActivityList({ activities, selected, onToggle, onClear }: Props) {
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
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
