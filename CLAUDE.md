# CLAUDE.md

Workflow guide for AI agents and developers working on this repo. Read it fully before changing anything.

## Project

Web app for students at Hanoi University of Science and Technology (HUST). It assigns the activities a student has already done to điểm rèn luyện (ĐRL) criteria so the total score is as high as possible.

MiniHack 2026, team "Edu đưa đi". Guiding rule: "Don't build everything. Build one thing that works well."

**Core feature:** pick completed activities → press "Xếp điểm" → see the best total, the criterion chosen for each activity, and which sections are full.

Architecture document (Vietnamese): `docs/kien-truc-he-thong.pdf`.

## Status

| Area | State |
|---|---|
| Backend routes, optimizer, tests | Done |
| Frontend page, search, before/after, suggestions | Done |
| Activities | 408 public CTSV activities in `backend/data/activities.json`, **with no criterion options** |
| Criteria | Placeholder values (`"isPlaceholder": true`) |
| Firestore mapping in `db.py` | Not verified: no record has been inspected |
| Qwen effort | Code and fallback done; never called with a real key |
| Deploy | Not done |

**Open blockers (need the team, not code):**
1. The official HUST ĐRL framework (sections, criteria, caps) to replace `criteria.json`.
2. A mapping from activity (or activity type) to criterion and points. Until it exists every total is 0.
3. A Firestore record to finish the field mapping in `db.py`.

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
- Never run the `vercel` CLI or `npm audit fix` (it downgrades eslint).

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
| Optimizer | `scipy.optimize.milp` |
| AI | Qwen through an OpenAI-compatible API, effort estimates only |
| Deploy | Vercel, two projects: `frontend/` and `backend/` |

No Docker, no Postgres, no Supabase, no Firebase emulator, no login system.

## Structure

```
backend/
  main.py          app, CORS, routes only
  db.py            Firestore client, cached reads, DEMO_MODE; the only place that maps source field names
  models.py        Pydantic models
  optimizer.py     pure function: no database, no AI
  effort.py        Qwen call and suggestion ranking
  data/            activities.json, criteria.json, student.json (mock)
  tests/           test_api.py, test_optimizer.py, test_effort.py
  key.json         NEVER commit
frontend/
  app/page.tsx     the only page
  components/      ActivityList, ResultPanel, Suggestions
  lib/api.ts       every backend call goes here
  lib/types.ts     mirrors backend/models.py; update both together
  lib/search.ts    diacritic-insensitive search
docs/              architecture PDF
```

## Environment variables

Backend:
- `FIREBASE_KEY`: service account JSON as a string. If unset, `backend/key.json` is read.
- `DEMO_MODE`: `true` reads `backend/data/*.json` and never contacts Firestore.
- `QWEN_API_KEY`, `QWEN_BASE_URL`, `QWEN_MODEL`: optional. Without them effort shows "Chưa đánh giá".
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
- Criterion points ≤ criterion `cap`; section points ≤ section `cap`; total ≤ 100.
- Ties: fewer activities wins. Same input, same output.
- Method: binary variable per (activity, option), continuous variable per criterion. Stage 1 maximizes the capped total; stage 2 keeps that total and minimizes activities used.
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
2. Add criterion options to activities from the team's mapping.
3. Inspect one Firestore record and finish `db.py`.
4. Deploy both projects through the Vercel dashboard; check that scipy fits the Python bundle limit.
5. Nice-to-have: filter activities by criteria that still need points.
