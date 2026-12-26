import type { Rubric } from "@/lib/types";

type Props = { rubric: Rubric; marked: Set<string>; onToggle: (criterionId: string) => void };

// Criteria with no iCTSV activity (GPA, certificates, awards) are ticked by the student.
export default function ManualCriteria({ rubric, marked, onToggle }: Props) {
  return (
    <details className="border-y py-2">
      <summary className="cursor-pointer">
        Tiêu chí tự đánh dấu (GPA, chứng chỉ, khen thưởng…){marked.size > 0 && ` · đã chọn ${marked.size}`}
      </summary>
      {rubric.categories.map((cat) =>
        cat.groups.map((g) => (
          <fieldset key={g.id} className="mt-3">
            <legend className="text-sm font-bold">{g.id} · {g.name} (tối đa {g.max})</legend>
            {g.criteria.map((c) => (
              <label key={c.id} className="flex gap-3 py-1 text-sm">
                <input type="checkbox" checked={marked.has(c.id)} onChange={() => onToggle(c.id)} />
                <span className="min-w-0 break-words">{c.id} · {c.name} ({c.points}đ)</span>
              </label>
            ))}
          </fieldset>
        )),
      )}
    </details>
  );
}
