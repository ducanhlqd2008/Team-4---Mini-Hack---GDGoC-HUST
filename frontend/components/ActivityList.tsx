import type { Activity } from "@/lib/types";

type Props = { activities: Activity[]; selected: Set<string>; onToggle: (id: string) => void };

export default function ActivityList({ activities, selected, onToggle }: Props) {
  if (activities.length === 0) return <p>Chưa có hoạt động nào.</p>;
  return (
    <ul className="divide-y border-y">
      {activities.map((a) => (
        <li key={a.id}>
          <label className="flex gap-3 py-2">
            <input type="checkbox" checked={selected.has(a.id)} onChange={() => onToggle(a.id)} />
            <span>
              {a.name}
              <span className="block text-sm text-gray-600">
                {a.start?.slice(0, 10)} · {a.location}
              </span>
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
}
