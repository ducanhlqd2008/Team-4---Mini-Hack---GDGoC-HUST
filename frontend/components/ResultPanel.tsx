import type { Activity, Criterion, OptimizeResult } from "@/lib/types";

type Props = { result: OptimizeResult; activities: Activity[]; criteria: Criterion[] };

export default function ResultPanel({ result, activities, criteria }: Props) {
  const activityNames = new Map(activities.map((activity) => [activity.id, activity.name]));
  const criterionPoints = new Map<string, number>();
  const criterionActivities = new Map<string, string[]>();
  for (const assignment of result.assignments) {
    criterionPoints.set(
      assignment.criterionId,
      (criterionPoints.get(assignment.criterionId) ?? 0) + assignment.points,
    );
    criterionActivities.set(assignment.criterionId, [
      ...(criterionActivities.get(assignment.criterionId) ?? []),
      activityNames.get(assignment.activityId) ?? assignment.activityId,
    ]);
  }

  return (
    <section aria-live="polite" className="space-y-4">
      <p className="text-sm text-gray-700">
        Điểm theo từng nhóm; hoạt động chỉ được tính một lần và tổng điểm không vượt 100.
      </p>
      {result.sections.map((section, index) => {
          const sectionCriteria = criteria.filter((criterion) => criterion.sectionId === section.id);
          const sectionPercent = section.cap > 0 ? Math.min((section.earned / section.cap) * 100, 100) : 0;
          return (
            <article key={section.id} className="rounded-md border-2 border-gray-900 bg-white p-3 shadow-[3px_3px_0_#1f2937] sm:p-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="min-w-0 text-sm font-bold text-gray-900 sm:text-base">
                  <span className="mr-2 inline-flex size-7 items-center justify-center rounded-full border-2 border-gray-900 text-xs tabular-nums">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  {section.name}
                </h2>
                <p className="shrink-0 rounded-full bg-gray-100 px-2.5 py-1 text-xs font-bold tabular-nums text-gray-900 sm:text-sm">
                  {section.earned} / {section.cap}
                </p>
              </div>
              <div
                className="mt-3 h-2.5 overflow-hidden rounded-full border border-gray-700 bg-gray-100"
                role="progressbar"
                aria-label={`Tiến độ ${section.name}`}
                aria-valuemin={0}
                aria-valuemax={section.cap}
                aria-valuenow={section.earned}
              >
                <div
                  className={`h-full transition-[width] ${sectionPercent >= 100 ? "bg-[#c9252c]" : "bg-[#17864c]"}`}
                  style={{ width: `${sectionPercent}%` }}
                />
              </div>
              {section.earned >= section.cap && section.cap > 0 && (
                <p className="mt-2 text-xs font-medium text-red-800">Đã chạm trần nhóm</p>
              )}
              {sectionCriteria.length > 0 && (
                <details className="mt-3 border-t border-gray-200 pt-2">
                  <summary className="cursor-pointer text-xs font-semibold text-gray-700">
                    Chi tiết {sectionCriteria.length} tiêu chí
                  </summary>
                  <ul className="mt-2 divide-y divide-gray-100">
                    {sectionCriteria.map((criterion) => {
                      const points = criterionPoints.get(criterion.id) ?? 0;
                      const percent = criterion.cap > 0 ? Math.min((points / criterion.cap) * 100, 100) : 0;
                      const assigned = criterionActivities.get(criterion.id) ?? [];
                      return (
                        <li key={criterion.id} className="py-2">
                          <div className="flex items-start justify-between gap-3">
                            <p className="min-w-0 text-xs leading-5 text-gray-700">
                              <span className="mr-1 font-bold text-gray-900">{criterion.id}</span>
                              {criterion.name}
                            </p>
                            <span className="shrink-0 text-xs font-medium tabular-nums text-gray-600">{points} / {criterion.cap}</span>
                          </div>
                          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-gray-100">
                            <div className="h-full bg-[#17864c]" style={{ width: `${percent}%` }} />
                          </div>
                          {assigned.map((activity) => (
                            <p key={activity} className="mt-1 text-xs text-gray-500">{activity}</p>
                          ))}
                        </li>
                      );
                    })}
                  </ul>
                </details>
              )}
            </article>
          );
      })}
      {result.unused.length > 0 && (
        <details className="rounded-md border-2 border-gray-900 bg-white px-4 py-3 shadow-[2px_2px_0_#1f2937]">
          <summary className="cursor-pointer text-sm font-medium text-gray-700">
            {result.unused.length} hoạt động chưa được tính
          </summary>
          <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-gray-600">
            {result.unused.map((id) => <li key={id}>{activityNames.get(id) ?? id}</li>)}
          </ul>
        </details>
      )}
    </section>
  );
}
