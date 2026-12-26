import type { Activity, Criterion, OptimizeResult } from "@/lib/types";

type Props = { result: OptimizeResult; activities: Activity[]; criteria: Criterion[]; before: number | null };

const pct = (earned: number, max: number) => (max > 0 ? Math.min((earned / max) * 100, 100) : 0);

export default function ResultPanel({ result, activities, criteria, before }: Props) {
  const names = new Map(activities.map((a) => [a.id, a.name]));
  const crit = new Map(criteria.map((c) => [c.id, c]));
  const counted = result.assignments.filter((a) => a.points > 0);
  return (
    <section aria-live="polite" className="space-y-4">
      {before !== null && (
        <p className="text-sm tabular-nums text-gray-700">
          Cách xếp hiện tại: {before} → Tối ưu: {result.total}{" "}
          <span className="font-bold text-[#17864c]">(+{Math.round((result.total - before) * 100) / 100})</span>
        </p>
      )}
      <p className="text-sm text-gray-700">
        Mỗi hoạt động chỉ tính cho một tiêu chí, mỗi tiêu chí chỉ tính một lần; điểm từng nhóm và mục không vượt trần, tổng không vượt 100.
      </p>
      {result.categories.map((cat, i) => {
        const full = cat.max > 0 && cat.earned >= cat.max;
        return (
          <article key={cat.id} className="rounded-md border-2 border-gray-900 bg-white p-3 shadow-[3px_3px_0_#1f2937] sm:p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="min-w-0 text-sm font-bold text-gray-900 sm:text-base">
                {String(i + 1).padStart(2, "0")}. {cat.name}
              </h2>
              <p className="shrink-0 text-sm font-bold tabular-nums text-gray-900">{cat.earned}/{cat.max}đ</p>
            </div>
            <div
              className="mt-3 h-2.5 overflow-hidden rounded-full border border-gray-700 bg-gray-100"
              role="progressbar"
              aria-label={`Tiến độ ${cat.name}`}
              aria-valuemin={0}
              aria-valuemax={cat.max}
              aria-valuenow={cat.earned}
            >
              <div className={`h-full transition-[width] ${full ? "bg-[#c9252c]" : "bg-[#17864c]"}`} style={{ width: `${pct(cat.earned, cat.max)}%` }} />
            </div>
            {full && <p className="mt-2 text-xs font-medium text-red-800">Trần: đã đủ {cat.earned}/{cat.max}đ — tích thêm sẽ không cộng dồn.</p>}
            <details className="mt-3 border-t border-gray-200 pt-2">
              <summary className="cursor-pointer text-xs font-semibold text-gray-700">Chi tiết {cat.groups.length} nhóm</summary>
              <ul className="mt-2 divide-y divide-gray-100">
                {cat.groups.map((g) => (
                  <li key={g.id} className="py-2">
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 text-xs leading-5 text-gray-700">
                        <span className="mr-1 font-bold text-gray-900">{g.id}</span>
                        {g.name}
                        {g.earned >= g.max && <span className="font-bold text-red-800"> · Đã đầy</span>}
                      </p>
                      <span className="shrink-0 text-xs font-medium tabular-nums text-gray-600">{g.earned}/{g.max}</span>
                    </div>
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-gray-100">
                      <div className="h-full bg-[#17864c]" style={{ width: `${pct(g.earned, g.max)}%` }} />
                    </div>
                    {counted
                      .filter((a) => a.criterionId.startsWith(`${g.id}.`))
                      .map((a) => (
                        <p key={`${a.activityId}-${a.criterionId}`} className="mt-1 text-xs text-gray-500">
                          {a.criterionId} · {a.activityId ? names.get(a.activityId) ?? a.activityId : "Tự đánh dấu"} · +{a.points}đ
                        </p>
                      ))}
                  </li>
                ))}
              </ul>
            </details>
          </article>
        );
      })}
      {counted.length > 0 && (
        <details className="rounded-md border-2 border-gray-900 bg-white px-4 py-3 shadow-[2px_2px_0_#1f2937]">
          <summary className="cursor-pointer text-sm font-medium text-gray-700">Bảng phân bổ ({counted.length} dòng)</summary>
          <table className="mt-3 w-full table-fixed text-left text-xs tabular-nums">
            <thead>
              <tr className="border-b"><th className="w-1/2 py-1">Hoạt động</th><th className="py-1">Tiêu chí</th><th className="w-12 py-1 text-right">Điểm</th></tr>
            </thead>
            <tbody>
              {counted.map((a) => (
                <tr key={`${a.activityId}-${a.criterionId}`} className="border-t align-top">
                  <td className="break-words py-1 pr-2">{a.activityId ? names.get(a.activityId) ?? a.activityId : <i>Tự đánh dấu</i>}</td>
                  <td className="break-words py-1 pr-2">{a.criterionId} · {crit.get(a.criterionId)?.name ?? ""}</td>
                  <td className="py-1 text-right">{a.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
      {result.unused.length > 0 && (
        <details className="rounded-md border-2 border-gray-900 bg-white px-4 py-3 shadow-[2px_2px_0_#1f2937]">
          <summary className="cursor-pointer text-sm font-medium text-gray-700">
            {result.unused.length} hoạt động không được tính (trùng tiêu chí, nhóm đã đầy hoặc chưa rõ tiêu chí)
          </summary>
          <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-gray-600">
            {result.unused.map((id) => <li key={id}>{names.get(id) ?? id}</li>)}
          </ul>
        </details>
      )}
    </section>
  );
}
