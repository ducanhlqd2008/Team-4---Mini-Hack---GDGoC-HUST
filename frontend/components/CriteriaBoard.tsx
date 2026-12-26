"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { groupLabel, upcomingDate } from "@/lib/rubric";
import { fold } from "@/lib/search";
import type { Activity, Criterion, OptimizeResult, Rubric } from "@/lib/types";

type Props = {
  rubric: Rubric;
  activities: Activity[];
  result: OptimizeResult | null;
  category: string | null; // null: one card per category; else one card per group of that category
  selected: Set<string>;
  onToggle: (id: string) => void;
  manual: Set<string>;
  onToggleManual: (id: string) => void;
  pins: Record<string, string>;
  onPin: (activityId: string, criterionId: string) => void;
};

type Card = { key: string; code: string; title: string; earned: number; max: number; ids: Set<string>; manual: Criterion[] };

const dayMonth = (d: Date) => d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });

export default function CriteriaBoard({ rubric, activities, result, category, selected, onToggle, manual, onToggleManual, pins, onPin }: Props) {
  const [query, setQuery] = useState("");
  const [allSpecial, setAllSpecial] = useState(false);
  const q = fold(useDeferredValue(query).trim());
  const now = useMemo(() => new Date(), []);
  const manualIds = useMemo(() => new Set(rubric.manual ?? []), [rubric]);
  const counted = useMemo(() => new Map((result?.assignments ?? []).flatMap((a) => (a.activityId ? [[a.activityId, a] as const] : []))), [result]);
  const points = useMemo(() => new Map(rubric.categories.flatMap((c) => c.groups.flatMap((g) => g.criteria.map((x) => [x.id, x] as const)))), [rubric]);

  const cards: Card[] = useMemo(() => {
    const earned = (id: string) => {
      for (const c of result?.categories ?? []) {
        if (c.id === id) return c.earned;
        const g = c.groups.find((x) => x.id === id);
        if (g) return g.earned;
      }
      return 0;
    };
    const scope = category ? rubric.categories.filter((c) => c.id === category) : rubric.categories;
    if (category) {
      return scope[0].groups.map((g) => ({
        key: g.id,
        code: groupLabel(rubric, g.id),
        title: g.name,
        earned: earned(g.id),
        max: g.max,
        ids: new Set(g.criteria.map((x) => x.id)),
        manual: g.criteria.filter((x) => manualIds.has(x.id)),
      }));
    }
    const out: Card[] = scope.map((c, i) => ({
      key: c.id,
      code: String(i + 1).padStart(2, "0"),
      title: c.name,
      earned: earned(c.id),
      max: c.max,
      ids: new Set(c.groups.flatMap((g) => g.criteria.map((x) => x.id))),
      manual: [],
    }));
    const special = scope.flatMap((c) => c.groups.flatMap((g) => g.criteria.filter((x) => manualIds.has(x.id))));
    if (special.length) {
      const earnedHere = (result?.assignments ?? []).filter((a) => a.activityId === null).reduce((s, a) => s + a.points, 0);
      out.push({ key: "manual", code: "★", title: "Điểm cộng đặc biệt", earned: earnedHere, max: 0, ids: new Set(), manual: special });
    }
    return out;
  }, [rubric, result, category, manualIds]);

  const shown = (a: Activity) => !q || fold(`${a.name} ${a.location}`).includes(q);
  const unknown = activities.filter((a) => a.criteriaIds.length === 0 && shown(a));

  const meta = (a: Activity) => {
    const d = upcomingDate(a, now);
    if (!d) return null;
    return (
      <span className="mt-0.5 block text-xs text-gray-500">
        Hạn {dayMonth(d)}
        {a.location && ` · ${a.location}`}
      </span>
    );
  };

  const where = (a: Activity, card: Card) => {
    const hit = counted.get(a.id);
    if (selected.has(a.id) && hit && !card.ids.has(hit.criterionId)) return <span className="text-gray-400" title="Được tính ở mục khác">→ {groupLabel(rubric, hit.criterionId.split(".").slice(0, 2).join("."))}</span>;
    const pts = hit && card.ids.has(hit.criterionId) ? hit.points : Math.max(0, ...a.criteriaIds.filter((id) => card.ids.has(id)).map((id) => points.get(id)?.points ?? 0));
    return <span className={hit && card.ids.has(hit.criterionId) ? "text-[#17864c]" : "text-gray-900"}>+{pts}đ</span>;
  };

  return (
    <div className="space-y-5">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Tìm hoạt động hoặc địa điểm"
        aria-label="Tìm hoạt động"
        className="px-box w-full max-w-md bg-white px-3 py-2 text-sm outline-none"
      />
      <div className="grid items-start gap-6 md:grid-cols-2">
        {cards.map((card) => {
          const rows = activities.filter((a) => a.criteriaIds.some((id) => card.ids.has(id)) && shown(a));
          const full = card.max > 0 && card.earned >= card.max;
          if (rows.length === 0 && card.manual.length === 0) return null;
          return (
            <section key={card.key} className="px-card p-5" aria-label={card.title}>
              <div className="flex items-start justify-between gap-3">
                <span className="px-code">{card.code}</span>
                <span className={`px-tag ${full ? "bg-[#d62830] text-white" : "bg-[#eef6fc]"}`}>
                  {card.max > 0 ? `${card.earned}/${card.max}` : `+${card.earned}`}
                </span>
              </div>
              <h2 className="mt-3 text-lg font-bold leading-snug">{card.title}</h2>
              <ul className="mt-3 space-y-1">
                {rows.map((a) => (
                  <li key={a.id}>
                    <label className="flex cursor-pointer items-start gap-3 py-1.5">
                      <input type="checkbox" className="px-check mt-0.5" checked={selected.has(a.id)} onChange={() => onToggle(a.id)} />
                      <span className="min-w-0 flex-1 text-sm leading-5">
                        {a.name}
                        {meta(a)}
                      </span>
                      <span className="shrink-0 text-sm font-bold tabular-nums">{where(a, card)}</span>
                    </label>
                  </li>
                ))}
                {(card.key === "manual" && !allSpecial ? card.manual.filter((c, i) => i < 4 || manual.has(c.id)) : card.manual).map((c) => (
                  <li key={c.id}>
                    <label className="flex cursor-pointer items-start gap-3 py-1.5">
                      <input type="checkbox" className="px-check mt-0.5" checked={manual.has(c.id)} onChange={() => onToggleManual(c.id)} />
                      <span className="min-w-0 flex-1 text-sm leading-5">
                        {c.name}
                        {rubric.exclusive?.some((s) => s.includes(c.id)) && <span className="text-xs text-gray-500"> (chỉ tính một mức)</span>}
                      </span>
                      <span className="shrink-0 text-sm font-bold tabular-nums">+{c.points}đ</span>
                    </label>
                  </li>
                ))}
              </ul>
              {card.key === "manual" && card.manual.length > 4 && (
                <button type="button" onClick={() => setAllSpecial((v) => !v)} className="font-pixel mt-2 text-lg text-[#b91f29] hover:underline">
                  {allSpecial ? "Thu gọn ▲" : `Xem thêm ${card.manual.filter((c, i) => i >= 4 && !manual.has(c.id)).length} tiêu chí ▼`}
                </button>
              )}
              {full && (
                <p className="mt-4 border-t-2 border-red-200 pt-3 text-xs font-bold text-[#c8202b]">
                  Trần: Đã đủ {card.earned}/{card.max}đ — tích thêm sẽ không cộng dồn.
                </p>
              )}
            </section>
          );
        })}
        {!category && unknown.length > 0 && (
          <section className="px-card p-5 md:col-span-2" aria-label="Chưa rõ tiêu chí">
            <span className="px-code">?</span>
            <h2 className="mt-3 text-lg font-bold">Chưa rõ tiêu chí</h2>
            <p className="text-xs text-gray-500">iCTSV chưa ghi tiêu chí: tự chọn tiêu chí để được tính.</p>
            <ul className="mt-3 space-y-2">
              {unknown.map((a) => (
                <li key={a.id} className="flex flex-wrap items-start gap-3">
                  <input type="checkbox" className="px-check mt-0.5" checked={selected.has(a.id)} onChange={() => onToggle(a.id)} aria-label={a.name} />
                  <span className="min-w-0 flex-1 text-sm">
                    {a.name}
                    {meta(a)}
                  </span>
                  <select
                    value={pins[a.id] ?? ""}
                    onChange={(e) => onPin(a.id, e.target.value)}
                    className="px-box max-w-full bg-white px-2 py-1 text-xs sm:max-w-64"
                    aria-label={`Tiêu chí cho ${a.name}`}
                  >
                    <option value="">Chọn tiêu chí…</option>
                    {[...points.values()].map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.id} · {c.name.slice(0, 50)} ({c.points}đ)
                      </option>
                    ))}
                  </select>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
