import type { Rubric } from "@/lib/types";

type Props = { rubric: Rubric; marked: Set<string>; onToggle: (criterionId: string) => void; category: string | null };

// "Điểm cộng đặc biệt": criteria with no iCTSV activity (GPA, certificates, awards), ticked by the student.
// Alternative levels of one task (rubric.exclusive) count once; ticking one unticks the others (see toggleManual).
export default function ManualCriteria({ rubric, marked, onToggle, category }: Props) {
  const exclusive = new Set((rubric.exclusive ?? []).flat());
  const cats = rubric.categories.filter((c) => !category || c.id === category);
  return (
    <details className="rounded-lg border-2 border-gray-900 bg-white/95 p-4 shadow-[5px_5px_0_#1f2937] sm:p-5">
      <summary className="cursor-pointer text-lg font-semibold">
        Điểm cộng đặc biệt
        <span className="block text-sm font-normal text-gray-600">
          Tiêu chí tự đánh dấu (GPA, chứng chỉ, khen thưởng…){marked.size > 0 && ` · đã chọn ${marked.size}`}
        </span>
      </summary>
      {cats.map((cat) =>
        cat.groups.map((g) => (
          <fieldset key={g.id} className="mt-4">
            <legend className="text-sm font-bold">{g.id} · {g.name} (tối đa {g.max}đ)</legend>
            {g.criteria.map((c) => (
              <label key={c.id} className="flex cursor-pointer items-start gap-3 py-1.5 text-sm">
                <input type="checkbox" checked={marked.has(c.id)} onChange={() => onToggle(c.id)} className="mt-0.5 size-4 shrink-0 accent-[#c9252c]" />
                <span className="min-w-0 flex-1 break-words">
                  {c.id} · {c.name}
                  {exclusive.has(c.id) && <span className="text-gray-500"> (chỉ tính một mức)</span>}
                </span>
                <span className="shrink-0 text-xs font-bold tabular-nums">+{c.points}đ</span>
              </label>
            ))}
          </fieldset>
        )),
      )}
    </details>
  );
}
