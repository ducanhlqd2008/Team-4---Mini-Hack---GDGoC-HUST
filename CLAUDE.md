# CLAUDE.md

Workflow guide for AI agents and developers working on this repo. Read it fully before changing anything.

## Project

Web app for students at Hanoi University of Science and Technology (HUST). It assigns the activities a student has already done to điểm rèn luyện (ĐRL) criteria so the total score is as high as possible.

MiniHack 2026, team "Edu đưa đi". Guiding rule: "Don't build everything. Build one thing that works well."

**Core feature:** pick completed activities → press "Xếp điểm" → see the best total, the criterion chosen for each activity, and which groups and categories are full.

Architecture document (Vietnamese): `docs/kien-truc-he-thong.md` is the source; `docs/kien-truc-he-thong.pdf` is generated from it. Update both together.

## Team decisions

Settled with the team. Do not change them without asking.

1. **A criterion holds at most one activity.** If activities A and B both go to criterion 1.1, only one counts; the other is a duplicate and earns nothing. This duplicate is the main pain point the app solves.
2. **An activity counts for at most one criterion**, chosen from its eligible `criteriaIds` (an activity often fits 3–4 criteria).
3. **Criteria add up inside a group, groups inside a category**, each capped at its `max` (e.g. III.1.a + III.1.b ≤ max of III.1). Total ≤ 100.
4. **Only iCTSV activities.** Students pick from the iCTSV catalog; there is no way to add a custom activity. Unknown ids are ignored and returned in `unused`.

## Status

| Area | State |
|---|---|
| Backend routes, optimizer, tests | Done |
| Frontend page, search, before/after, suggestions | Done |
| Activities | 408 public CTSV activities in `backend/data/activities.json`, plus the 173 semester activities missing from it (added by title). 197 have eligible criteria from `activities-2026-1.json` |
| Criteria | Official HUST rubric 2026.1 in `backend/data/criteria-2026-1.json`: 5 categories, 13 groups, 58 criteria |
| Firestore mapping in `db.py` | Not verified: no record has been inspected |
| Gemini effort | Code and fallback done; never called with a real key |
| Deploy | Config ready (`firebase.json`, `backend/Dockerfile`, static export); not deployed yet |

**Open blockers (need the team, not code):**
1. Verify group V.1 max on iCTSV (6 in our data and in the team checklist sheet, one source says 10). Confirm the exclusive sets, and whether a student who is cán bộ in two places may count two V.1 levels.
5. Verify the grade thresholds in `criteria-2026-1.json` (`grades`, from Thông tư 16/2015: Xuất sắc ≥90, Tốt ≥80, Khá ≥65, Trung bình ≥50, Yếu ≥35). One source says Thông tư 40/2026 replaced it with other thresholds; check HUST's current guide.
2. Activities outside the 2026.1 mapping are `unknown`: the student picks the criterion. Live iCTSV `CriteriaLst` is used when a record has it.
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
| iCTSV activities (name, description, time, place, deadline) | Firestore collection `activities`; copy in `backend/data/activities.json` for `DEMO_MODE` | Team, outside the app. The app only reads. |
| Eligible criteria per activity | Live iCTSV `CriteriaLst`, else `backend/data/activities-<semester>.json` (AId → criteria) | Team, by hand |
| ĐRL rubric (categories, groups, criteria, points, max) | `backend/data/criteria-<semester>.json` only, never Firestore | Team, by hand |
| Mock student | `backend/data/student.json` (own placement puts two activities on I.1.b: 21 → 31 after optimizing) | Team, by hand |
| Demo activity list | `backend/data/demo.json` (10 ids) | Team, by hand |
| A student's picks | Browser state only (frontend), sent with each request | Student |
| Backend cache | Process memory (`functools.cache` in `db.py`) | Backend |

No student data is stored on any server.

Refresh the demo catalog with `cd backend && python import_ctsv_activities.py --dry-run`, then run without `--dry-run` to write `data/activities.json`. The importer uses the public iCTSV endpoint without an authorization token, normalizes its fields and HTML descriptions in `db.py`, and never writes to Firestore.

## Where AI is called

Only one step calls AI: `POST /suggestions`, in `backend/effort.py`.

1. The optimizer (no AI) computes the gain of every open activity.
2. The top 10 by gain go to Gemini, one call each, 10 s timeout, results cached in process.
3. Gemini returns `{effort: 1-5, reason}`, checked by Pydantic.
4. Suggestions are ranked by gain / effort. If Gemini is not configured or hits the free-tier rate limit, times out or returns bad JSON, effort is `null` and the UI shows "Chưa đánh giá".

`/optimize`, `/plan`, `/activities`, `/criteria` and `/student` never call AI. AI never calculates points and never picks a criterion.

## Structure

```
backend/
  main.py          app, CORS, routes only
  db.py            Firestore client, cached reads, DEMO_MODE; the only place that maps source field names
  import_ctsv_activities.py   manual public iCTSV catalog import; writes only the demo JSON snapshot
  models.py        Pydantic models
  optimizer.py     pure function: no database, no AI
  planner.py       /plan: upcoming activities, duplicates, moves, priority (keyword heuristics, no AI)
  effort.py        Gemini call and suggestion ranking
  data/            activities.json, criteria-<semester>.json, activities-<semester>.json, student.json (mock)
  tests/           test_api.py, test_optimizer.py, test_planner.py, test_effort.py
  key.json         NEVER commit
frontend/
  app/page.tsx     the only page
  components/      CriteriaBoard, ResultPanel, Suggestions
  lib/api.ts       every backend call goes here
  lib/types.ts     mirrors backend/models.py; update both together
  lib/search.ts    diacritic-insensitive search
docs/              architecture (.md source, .pdf generated)
firebase.json      Hosting config and /api rewrite to Cloud Run
```

## Environment variables

Backend:
- `FIREBASE_KEY`: service account JSON as a string. If unset, `backend/key.json` is read; if that is missing too (Cloud Run), the service's own service account is used.
- `DEMO_MODE`: `true` reads `backend/data/*.json` and never contacts Firestore. It shows only the 10 activities in `data/demo.json` (one page; the mock student did 6, 4 are open for suggestions).
- `DEMO_FULL_CATALOG`: `true` shows the whole catalog in demo mode.
- `GEMINI_API_KEY`: optional, free from https://aistudio.google.com/apikey. Without it effort shows "Chưa đánh giá".
- `GEMINI_MODEL`: optional, defaults to `gemini-flash-lite-latest`.
- `CORS_ORIGINS`: comma-separated; defaults to `*`.

Frontend:
- `NEXT_PUBLIC_API_URL`: defaults to `http://localhost:8000`.

## Data model

```
Activity    { id, name, description, start, end, location, registerDeadline, criteriaIds, eligibility: ictsv|mapping|unknown, unmappedCIds }
Option      { criterionId, points }
Rubric      { semester, totalMax, categories: Category[], exclusive: string[][], grades: { min, name }[], manual: string[] }   exclusive = alternative levels, at most one counts; manual = criteria with no iCTSV activity, ticked by the student
Category    { id, name, max, groups: Group[] }
Group       { id, name, max, criteria: Criterion[] }
Criterion   { id, cId, name, points }       id = our code ("III.1.b"), cId = iCTSV CId
Student     { id, name, completedActivityIds, ownAssignments, ownTotal }   mock only

OptimizeRequest  { activityIds, pinned: { activityId, criterionId }[], manualCriteria: string[] }
Assignment       { activityId (null = marked by hand), criterionId, points }
OptimizeResult   { total, grade (xếp loại, from rubric.grades), assignments, categories: { id, name, earned, max, groups: {...}[] }[], unused }
Suggestion       { activityId, gain, criterionId (where it would count), effort: 1-5 | null, reason | null }
```

Hosted data may use other field names. Map them in `db.py` only. Never rename or write to hosted data.

## API

| Method | Path | Returns |
|---|---|---|
| GET | `/health` | `{ ok, source: "firestore" or "demo" }` |
| GET | `/activities` | `Activity[]` |
| GET | `/criteria` | `Rubric` for the current semester (`SEMESTER`, default 2026.1) |
| GET | `/student` | `Student` (mock) |
| POST | `/optimize` | `OptimizeResult` |
| POST | `/suggestions` | `Suggestion[]` |
| POST | `/plan` | `ScenarioPlan`: each upcoming activity checked (duplicate, expired, moves, priority) and the best plan |

## Optimizer rules

- Each activity counts for **at most one** of its eligible criteria.
- Each criterion counts **once**, for its full `points`, however many activities sit on it.
- **Alternative levels of one task count once** (the best one): each set in the rubric's `exclusive` (2026.1: V.1.a/b/c, V.2.b/c, V.3.g/h). A level ticked by hand may be replaced by a better level backed by an activity.
- group = min(Σ achieved criteria, group.max); category = min(Σ groups, category.max); total = min(Σ categories, 100).
- Pinned activities keep the student's criterion; manual criteria (GPA, certificates, awards) count without an activity.
- Eligibility order: live iCTSV `CriteriaLst[].CId` → semester mapping on AId → `unknown` (student picks). Never guessed. CIds outside the rubric are kept as `unmappedCIds`.
- Ties: fewer activities wins. Same input, same output.
- Method: binary per (activity, eligible criterion), binary per criterion achieved, continuous per group and category. Stage 1 maximizes the capped total; stage 2 keeps it and minimizes activities used.
- Any change must keep the brute-force comparison test passing.
- AI never calculates points and never picks a criterion.

Points and max values live only in `criteria-<semester>.json`.

## Design

- Interface text in Vietnamese. Code, comments and commits in English.
- **Source of truth: Figma file "Synapse-7", page "Final"** (https://www.figma.com/design/0IUe0S79MpksrpUCXtOCSZ/Synapse-7?node-id=45-839). Three screens: 01 Hoạt động, 02 Tổng điểm, 03 Tương lai.
- Theme "NOEL-DRL": light winter-sky background with snow, red header and bottom bar, green headings and progress, red when a cap is full; thick dark borders with hard offset shadows; Inter font; tabular numbers.
- Header: brand, the three steps, and the live total with its grade ("73/100 • Khá"). Bottom bar: "Đã chọn N mục • Tạm tính T/100đ" and the next-step button.
- Pixel style: square corners, 3 px dark borders, hard offset shadows, VT323 pixel font for brand, tabs, badges and numbers (Inter for body text), string lights under the header, candy-cane stripe on the bottom bar.
- Screen 1 is a board of cards: "Tất cả" shows one card per category (01–05) plus "Điểm cộng đặc biệt"; a TC tab shows one card per group (1.1, 1.2…). Each row is a checkbox, the name and the points. Only upcoming activities show their deadline and place.
- Screen 1: category tabs TC1–TC5 (rubric categories I–V in order) with earned/max; show "Trần: đã đủ X/Yđ — tích thêm sẽ không cộng dồn" when a category is full.
- Mobile first (check at 390 px). The total score is the largest number on screen 2.
- No emoji icons or marketing hero section.
- No HUST or iCTSV logo; never look like an official school site.
- Footer: "Công cụ của sinh viên, không phải hệ thống chính thức của nhà trường."

## Safety

- Never commit, print or paste `key.json` or any `.env` file.
- Never ask for, store or log a student's HUST password, session token or MSSV. Do not run requests that use a student's token.
- Firestore is read-only. Keep the cache: ~600 activities cost ~600 reads per full load.
- Use only mock student data in the demo.

## Next steps

1. Verify group V.1 max (6 vs 10) on iCTSV.
2. Re-extract criterion options and the evidence deadline from iCTSV descriptions; add `evidenceDeadline` to `Activity` and a list of upcoming deadlines in the UI.
3. Inspect one Firestore record and finish `db.py`.
4. Deploy (needs the Firebase project on the Blaze plan, required by Cloud Run):
   ```bash
   gcloud run deploy edu-dua-di-api --source backend --region asia-southeast1 --allow-unauthenticated --set-env-vars DEMO_MODE=true
   cd frontend && NEXT_PUBLIC_API_URL=/api npm run build && cd .. && firebase deploy --only hosting
   ```
5. Nice-to-have: filter activities by criteria that still need points.
6. Screens 3–4 of "Luồng chính": the backend is done in `POST /plan` (why an upcoming activity adds nothing, `moves`, planned list). No UI calls it yet. Its ranking weights (points .45, deadline .25, online .15, duration .15) are the PR author's defaults, not agreed by the team.

Decided: the effort model is Gemini (free tier). Still open: are section targets (e.g. TC5 target 15 of 20) set by the student or fixed?
