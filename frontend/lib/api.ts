import type { Activity, CriteriaResponse, OptimizeResult, Student, Suggestion } from "./types";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { "content-type": "application/json", ...init?.headers },
  });
  if (!res.ok) throw new Error(`${path} ${res.status}`);
  return res.json();
}

export const getActivities = () => request<Activity[]>("/activities");
export const getCriteria = () => request<CriteriaResponse>("/criteria");
export const optimize = (activityIds: string[]) =>
  request<OptimizeResult>("/optimize", { method: "POST", body: JSON.stringify({ activityIds }) });
export const getStudent = () => request<Student>("/student");
export const getSuggestions = (activityIds: string[]) =>
  request<Suggestion[]>("/suggestions", { method: "POST", body: JSON.stringify({ activityIds }) });
