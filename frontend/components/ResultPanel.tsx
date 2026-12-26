import type { Activity, OptimizeResult } from "@/lib/types";

type Props = { result: OptimizeResult; activities: Activity[] };

export default function ResultPanel({ result, activities }: Props) {
  const name = (id: string) => activities.find((a) => a.id === id)?.name ?? id;
  return (
    <section aria-live="polite" className="space-y-4">
      <p className="text-6xl font-bold tabular-nums">{result.total}</p>
      <table className="w-full text-left tabular-nums">
        <thead>
          <tr><th>Hoạt động</th><th>Tiêu chí</th><th>Điểm</th></tr>
        </thead>
        <tbody>
          {result.assignments.map((a) => (
            <tr key={a.activityId} className="border-t">
              <td>{name(a.activityId)}</td><td>{a.criterionId}</td><td>{a.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table className="w-full text-left tabular-nums">
        <thead>
          <tr><th>Mục</th><th>Đạt</th><th>Tối đa</th></tr>
        </thead>
        <tbody>
          {result.sections.map((s) => (
            <tr key={s.id} className="border-t">
              <td>{s.name}{s.earned >= s.cap ? " (đã đầy)" : ""}</td><td>{s.earned}</td><td>{s.cap}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {result.unused.length > 0 && <p>Không dùng: {result.unused.map(name).join(", ")}</p>}
    </section>
  );
}
