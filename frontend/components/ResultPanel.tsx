import type { Activity, Criterion, OptimizeResult } from "@/lib/types";

type Props = { result: OptimizeResult; activities: Activity[]; criteria: Criterion[]; before: number | null };

export default function ResultPanel({ result, activities, criteria, before }: Props) {
  const name = (id: string) => activities.find((a) => a.id === id)?.name ?? id;
  const crit = (id: string) => {
    const c = criteria.find((x) => x.id === id);
    return c ? `${c.id} · ${c.name}` : id;
  };
  return (
    <section aria-live="polite" className="space-y-4">
      <div>
        <p className="text-sm text-gray-600">Tổng điểm tối ưu</p>
        <p className="text-7xl font-bold text-red-800 tabular-nums">{result.total}</p>
        {before !== null && (
          <p className="tabular-nums">
            Cách xếp hiện tại: {before} → Tối ưu: {result.total}{" "}
            <span className="font-bold">(+{Math.round((result.total - before) * 100) / 100})</span>
          </p>
        )}
      </div>
      {result.assignments.length > 0 && (
        <table className="w-full table-fixed text-left text-sm tabular-nums">
          <thead>
            <tr className="border-b"><th className="w-1/2">Hoạt động</th><th>Tiêu chí</th><th className="w-12 text-right">Điểm</th></tr>
          </thead>
          <tbody>
            {result.assignments.map((a) => (
              <tr key={`${a.activityId}-${a.criterionId}`} className="border-t align-top">
                <td className="break-words py-1 pr-2">{a.activityId ? name(a.activityId) : <i>Tự đánh dấu</i>}</td>
                <td className="break-words py-1 pr-2">{crit(a.criterionId)}</td>
                <td className="py-1 text-right">{a.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <table className="w-full table-fixed text-left text-sm tabular-nums">
        <thead>
          <tr className="border-b"><th>Mục</th><th className="w-12 text-right">Đạt</th><th className="w-12 text-right">Tối đa</th></tr>
        </thead>
        <tbody>
          {result.categories.flatMap((cat) => [
            <tr key={cat.id} className="border-t align-top font-bold">
              <td className="break-words py-1 pr-2">
                {cat.id}. {cat.name}
                {cat.earned >= cat.max && <span className="text-red-800"> · Đã đầy</span>}
              </td>
              <td className="py-1 text-right">{cat.earned}</td>
              <td className="py-1 text-right">{cat.max}</td>
            </tr>,
            ...cat.groups.map((g) => (
              <tr key={g.id} className="align-top text-gray-700">
                <td className="break-words py-1 pl-4 pr-2">
                  {g.id} · {g.name}
                  {g.earned >= g.max && <span className="font-bold text-red-800"> · Đã đầy</span>}
                </td>
                <td className="py-1 text-right">{g.earned}</td>
                <td className="py-1 text-right">{g.max}</td>
              </tr>
            )),
          ])}
        </tbody>
      </table>
      {result.unused.length > 0 && (
        <p className="text-sm text-gray-600">
          Không tính điểm ({result.unused.length}): {result.unused.map(name).join("; ")}
        </p>
      )}
    </section>
  );
}
