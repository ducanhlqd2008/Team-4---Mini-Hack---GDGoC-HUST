"use client";

import { useState } from "react";
import { getSuggestions } from "@/lib/api";
import type { Activity, OptimizeRequest, Suggestion } from "@/lib/types";

type Props = { request: OptimizeRequest; activities: Activity[] };

export default function Suggestions({ request, activities }: Props) {
  const [items, setItems] = useState<Suggestion[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const name = (id: string) => activities.find((a) => a.id === id)?.name ?? id;

  const load = async () => {
    setBusy(true);
    setError(false);
    try {
      setItems(await getSuggestions(request));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-2">
      <button onClick={load} disabled={busy} className="border border-red-800 px-4 py-2 text-red-800 disabled:opacity-50">
        {busy ? "Đang tìm..." : "Gợi ý hoạt động nên tham gia"}
      </button>
      {error && <p role="alert" className="text-red-800">Không lấy được gợi ý.</p>}
      {items?.length === 0 && <p>Chưa có gợi ý: không hoạt động nào còn mở thêm được điểm.</p>}
      {items && items.length > 0 && (
        <p className="text-sm text-gray-600">
          Mức công sức và lý do do AI (Gemini) ước lượng, chỉ để tham khảo. Điểm và tiêu chí do thuật toán tính, không dùng AI.
        </p>
      )}
      {items && items.length > 0 && (
        <table className="w-full table-fixed text-left text-sm tabular-nums">
          <thead>
            <tr className="border-b"><th>Hoạt động</th><th className="w-14 text-right">+Điểm</th><th className="w-28 text-right">Công sức (AI)</th></tr>
          </thead>
          <tbody>
            {items.map((s) => (
              <tr key={s.activityId} className="border-t align-top">
                <td className="break-words py-1 pr-2">
                  {name(s.activityId)}
                  {s.reason && <span className="block text-gray-600">{s.reason}</span>}
                </td>
                <td className="py-1 text-right">{s.gain}</td>
                <td className="py-1 text-right">{s.effort ? `${s.effort}/5` : "Chưa đánh giá"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
