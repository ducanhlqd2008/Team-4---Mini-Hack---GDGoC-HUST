# CLAUDE.md

Workflow guide for AI agents and developers working on this repo. Read it fully before changing anything.

## Project

Web app for students at Hanoi University of Science and Technology (HUST). It assigns the activities a student has already done to điểm rèn luyện (ĐRL) criteria so the total score is as high as possible.

MiniHack 2026, team "Edu đưa đi". Guiding rule: "Don't build everything. Build one thing that works well."

**Core feature:** pick completed activities → press "Xếp điểm" → see the best total, the criterion chosen for each activity, and which sections are full.

Architecture document (Vietnamese): `docs/kien-truc-he-thong.md` is the source; `docs/kien-truc-he-thong.pdf` is generated from it. Update both together.

## Team decisions

Settled with the team. Do not change them without asking.

1. **A criterion holds at most one activity.** If activities A and B both go to criterion 1.1, only one counts; the other is a duplicate and earns nothing. This duplicate is the main pain point the app solves.
2. **An activity counts for at most one criterion**, chosen from its own `options` (an activity often fits 3–4 criteria).
3. **Criteria in one section add up**, up to the section cap (e.g. 1.1 + 1.2 + 1.3 ≤ cap of section 1). Total ≤ 100.
4. **Only iCTSV activities.** Students pick from the iCTSV catalog; there is no way to add a custom activity. Unknown ids are ignored and returned in `unused`.

## Status

| Area | State |
|---|---|
| Backend routes, optimizer, tests | Done |
| Frontend page, search, before/after, suggestions | Done |
| Activities | 408 public CTSV activities in `backend/data/activities.json`, **with no criterion options** |
| Criteria | Placeholder values (`"isPlaceholder": true`) |
| Firestore mapping in `db.py` | Not verified: no record has been inspected |
| Gemini effort | Code and fallback done; never called with a real key |
| Deploy | Config ready (`firebase.json`, `backend/Dockerfile`, static export); not deployed yet |

**Open blockers (need the team, not code):**
1. The official HUST ĐRL framework (sections, criteria, caps) to replace `criteria.json`.
2. Criterion options per activity. iCTSV already publishes them in each activity's description (e.g. "Tiêu chí: Tham gia hoạt động, sự kiện liên quan đến NCKH, học thuật, chuyên môn (Tối đa: 3 điểm)"), but the current `activities.json` dropped the description. Re-extract them and match the criterion name to `criteria.json` in code (no AI). Until then every total is 0.
3. A Firestore record to finish the field mapping in `db.py`.
4. The evidence deadline (hạn nộp minh chứng) for each activity, from the same iCTSV description.

## Workflow

1. **Branch.** Never work on `main` directly. Use `feat/…`, `fix/…` or `docs/…`.
2. **Read first.** Read the files you will touch and their tests.
3. **Small change.** One concern per change. No dependency, page or feature that is not listed in this file without team approval.
4. **Test.** Run every check below. All must pass.
5. **Small commit.** One logical change per commit, message in English, imperative mood (e.g. "Add section cap test"). No `Co-Authored-By` or "Generated with" lines.
6. **Report.** 3 lines or fewer: what changed, what was checked, what is still risky.
7. **Push only when asked.** Pushing and merging are team decisions.

Rules for agents:
- Ask only when blocked, or when a real iCTSV field or ĐRL rule is unknown. **Never invent ĐRL rules or point values.**
- Make small choices yourself and mention them in the report.
- If a fix fails twice, stop and explain the problem.
- Never run `firebase deploy`, `gcloud run deploy` or `npm audit fix` (it downgrades eslint). Deploying is a team decision.

## Checks

```bash
# backend
cd backend
python3 -m venv .venv && source .venv/bin/activate   # Python 3.12 target; 3.11 works
pip install -r requirements.txt
pytest
DEMO_MODE=true uvicorn main:app --reload             # http://localhost:8000

# frontend
cd frontend
npm install
npm run test                                         # Vitest
npm run build
npm run dev                                          # http://localhost:3000
```

Before calling a change done: `pytest`, `npm run test` and `npm run build` pass, and with `DEMO_MODE=true` the page shows a result after "Xếp điểm".

## Stack

| Part | Choice |
|---|---|
| Frontend | Next.js (App Router), TypeScript, Tailwind |
| Backend | FastAPI, Python 3.12 |
| Database | Firestore on Firebase, read-only |
| Google tech | Cloud Firestore (activity catalog), Firebase Hosting (frontend), Cloud Run (backend), Gemini API (effort estimates) |
| Optimizer | `scipy.optimize.milp` (HiGHS) |
| AI | Gemini API free tier (Google AI Studio key) through its OpenAI-compatible endpoint, effort estimates only. Default model `gemini-flash-lite-latest` |
| Tests | pytest (backend), Vitest (frontend) |
| Deploy | Frontend: Firebase Hosting (static export in `frontend/out`). Backend: Cloud Run (`backend/Dockerfile`). Hosting rewrites `/api/**` to Cloud Run, so both share one domain. |

No Docker, no Postgres, no Supabase, no Firebase emulator, no login system. (The proposal named PostgreSQL/Supabase; the team replaced it with Firestore.)

## Where data lives

| Data | Stored in | Written by |
|---|---|---|
| iCTSV activities (name, time, place, deadline, criterion options) | Firestore collection `activities`; copy in `backend/data/activities.json` for `DEMO_MODE` | Team, outside the app. The app only reads. |
| ĐRL framework (sections, criteria, caps) | `backend/data/criteria.json` only, never Firestore | Team, by hand |
| Mock student | `backend/data/student.json` | Team, by hand |
| A student's picks | Browser state only (frontend), sent with each request | Student |
| Backend cache | Process memory (`functools.cache` in `db.py`) | Backend |

No student data is stored on any server.

## Where AI is called

Only one step calls AI: `POST /suggestions`, in `backend/effort.py`.

1. The optimizer (no AI) computes the gain of every open activity.
2. The top 10 by gain go to Gemini, one call each, 10 s timeout, results cached in process.
3. Gemini returns `{effort: 1-5, reason}`, checked by Pydantic.
4. Suggestions are ranked by gain / effort. If Gemini is not configured or hits the free-tier rate limit, times out or returns bad JSON, effort is `null` and the UI shows "Chưa đánh giá".

`/optimize`, `/activities`, `/criteria` and `/student` never call AI. AI never calculates points and never picks a criterion.

## Structure

```
backend/
  main.py          app, CORS, routes only
  db.py            Firestore client, cached reads, DEMO_MODE; the only place that maps source field names
  models.py        Pydantic models
  optimizer.py     pure function: no database, no AI
  effort.py        Gemini call and suggestion ranking
  data/            activities.json, criteria.json, student.json (mock)
  tests/           test_api.py, test_optimizer.py, test_effort.py
  key.json         NEVER commit
frontend/
  app/page.tsx     the only page
  components/      ActivityList, ResultPanel, Suggestions
  lib/api.ts       every backend call goes here
  lib/types.ts     mirrors backend/models.py; update both together
  lib/search.ts    diacritic-insensitive search
docs/              architecture (.md source, .pdf generated)
firebase.json      Hosting config and /api rewrite to Cloud Run
```

## Environment variables

Backend:
- `FIREBASE_KEY`: service account JSON as a string. If unset, `backend/key.json` is read; if that is missing too (Cloud Run), the service's own service account is used.
- `DEMO_MODE`: `true` reads `backend/data/*.json` and never contacts Firestore.
- `GEMINI_API_KEY`: optional, free from https://aistudio.google.com/apikey. Without it effort shows "Chưa đánh giá".
- `GEMINI_MODEL`: optional, defaults to `gemini-flash-lite-latest`.
- `CORS_ORIGINS`: comma-separated; defaults to `*`.

Frontend:
- `NEXT_PUBLIC_API_URL`: defaults to `http://localhost:8000`.

## Data model

```
Activity    { id, name, start, end, location, registerDeadline, options: Option[] }
Option      { criterionId, points }
Criterion   { id, sectionId, name, cap }
Section     { id, name, cap }
Student     { id, name, completedActivityIds, ownAssignments, ownTotal }   mock only

OptimizeRequest  { activityIds: string[] }
Assignment       { activityId, criterionId, points }
OptimizeResult   { total, assignments, sections: { id, name, earned, cap }[], unused: string[] }
Suggestion       { activityId, gain, effort: 1-5 | null, reason | null }
```

Hosted data may use other field names. Map them in `db.py` only. Never rename or write to hosted data.

## API

| Method | Path | Returns |
|---|---|---|
| GET | `/health` | `{ ok, source: "firestore" or "demo" }` |
| GET | `/activities` | `Activity[]` |
| GET | `/criteria` | `{ sections, criteria, isPlaceholder }` |
| GET | `/student` | `Student` (mock) |
| POST | `/optimize` | `OptimizeResult` |
| POST | `/suggestions` | `Suggestion[]` |

## Optimizer rules

- Each activity counts for **at most one** criterion, chosen from its own `options`.
- Each criterion holds **at most one** activity (no stacking inside a criterion). Its points = that activity's option points, ≤ criterion `cap`.
- Criteria in a section add up: section points ≤ section `cap`; total ≤ 100.
- Ties: fewer activities wins. Same input, same output.
- Method: binary variable per (activity, option), continuous variable per criterion. Constraints: Σ per activity ≤ 1, Σ per criterion ≤ 1. Stage 1 maximizes the capped total; stage 2 keeps that total and minimizes activities used.
- Any change must keep the brute-force comparison test passing.
- AI never calculates points and never picks a criterion.

Caps live only in `criteria.json`. While `"isPlaceholder": true`, the UI shows "Dữ liệu tiêu chí mẫu".

## Design

- Interface text in Vietnamese. Code, comments and commits in English.
- Mobile first (check at 390 px). The total score is the largest thing on the page.
- A HUST student's score sheet: white paper, thin table rules, one deep red accent, tabular numbers.
- No gradients, glass effects, emoji icons or marketing hero section.
- No HUST or iCTSV logo; never look like an official school site.
- Footer: "Công cụ của sinh viên, không phải hệ thống chính thức của nhà trường."

## Safety

- Never commit, print or paste `key.json` or any `.env` file.
- Never ask for, store or log a student's HUST password, session token or MSSV. Do not run requests that use a student's token.
- Firestore is read-only. Keep the cache: ~600 activities cost ~600 reads per full load.
- Use only mock student data in the demo.

## Next steps

1. Replace `criteria.json` with the official framework and set `isPlaceholder` to `false`.
2. Re-extract criterion options and the evidence deadline from iCTSV descriptions; add `evidenceDeadline` to `Activity` and a list of upcoming deadlines in the UI.
3. Inspect one Firestore record and finish `db.py`.
4. Deploy (needs the Firebase project on the Blaze plan, required by Cloud Run):
   ```bash
   gcloud run deploy edu-dua-di-api --source backend --region asia-southeast1 --allow-unauthenticated --set-env-vars DEMO_MODE=true
   cd frontend && NEXT_PUBLIC_API_URL=/api npm run build && cd .. && firebase deploy --only hosting
   ```
5. Nice-to-have: filter activities by criteria that still need points.
6. Discussed, needs team approval before building (screens 3–4 of "Luồng chính"):
   - Tell the student *why* an activity is in `unused` (duplicate of which activity, or section full).
   - In `/suggestions`, list the old activities that must move to another criterion to make room (`moves`).
   - A "Dự kiến" (planned) list: optimize done + planned activities and suggest what to do next.

Decided: the effort model is Gemini (free tier). Still open: are section targets (e.g. TC5 target 15 of 20) set by the student or fixed?
