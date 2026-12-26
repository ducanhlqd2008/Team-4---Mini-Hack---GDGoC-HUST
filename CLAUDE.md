# CLAUDE.md

## Project

Web app for students at Hanoi University of Science and Technology (HUST). It assigns the activities a student has already done to điểm rèn luyện (ĐRL) criteria so the total score is as high as possible.

MiniHack 2026, team "Edu đưa đi". The whole event is 7 hours. The rule is: "Don't build everything. Build one thing that works well."

**Core feature (must work end to end):** pick completed activities → press "Xếp điểm" → see the best total, the criterion chosen for each activity, and which sections are full.

**Nice-to-have, only after the core works:**
1. Filter activities by criteria that still need points.
2. Suggest activities with the most points for the least effort. Qwen estimates effort.

## How to work

- Work through the phases below in order. **Do Phase 1 (framework) first, and nothing else.**
- At the end of each phase: run its checks, commit, report in 3 lines or fewer, then stop and wait for "next".
- Skip long planning documents. Make small choices yourself and mention them in the report.
- Ask only when blocked, or when a real iCTSV field or ĐRL rule is unknown. Never invent ĐRL rules or point values.
- Do not add a dependency, page, or feature that is not listed here.
- If a fix fails twice, stop and explain the problem.

## Stack

| Part | Choice |
|---|---|
| Frontend | Next.js (App Router), TypeScript, Tailwind |
| Backend | FastAPI, Python 3.12 |
| Database | Firestore, already hosted on Firebase |
| Optimizer | `scipy.optimize.milp` |
| AI | Qwen through an API, effort estimates only |
| Deploy | Vercel, as two projects: `frontend/` and `backend/` |

No Docker, no Postgres, no Supabase, no Firebase emulator, and no login system.

## Structure

```
.
├── CLAUDE.md
├── .gitignore
├── backend/
│   ├── main.py            # app, CORS, routes only
│   ├── db.py              # Firestore client, cached reads
│   ├── models.py          # Pydantic models
│   ├── optimizer.py       # pure function, no database, no AI
│   ├── effort.py          # Qwen call (Phase 5)
│   ├── data/
│   │   ├── activities.json  # saved copy for demo mode
│   │   ├── criteria.json    # ĐRL sections, caps, criteria
│   │   └── student.json     # mock student
│   ├── tests/
│   ├── requirements.txt
│   ├── .env.example
│   └── key.json           # NEVER commit
└── frontend/
    ├── app/
    ├── components/
    ├── lib/api.ts         # every backend call goes here
    ├── lib/types.ts       # mirrors backend/models.py
    └── .env.example
```

## Commands

```bash
# backend
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload      # http://localhost:8000
pytest

# frontend
cd frontend
npm install
npm run dev                    # http://localhost:3000
npm run test                   # Vitest
npm run build
```

## Environment variables

Backend:
- `FIREBASE_KEY`: full service account JSON as a string. Used on Vercel. If unset, read `backend/key.json`.
- `DEMO_MODE`: `true` reads `backend/data/*.json` and never contacts Firestore.
- `QWEN_API_KEY`, `QWEN_BASE_URL`, `QWEN_MODEL`: Phase 5 only.

Frontend:
- `NEXT_PUBLIC_API_URL`: defaults to `http://localhost:8000`.

## Data model

This is our internal shape. The hosted Firestore documents may use other names: inspect one document first, then map fields in `db.py` only. Do not rename or write to hosted data.

```
Activity    { id, name, start, end, location, registerDeadline, options: Option[] }
Option      { criterionId, points }
Criterion   { id, sectionId, name, cap }
Section     { id, name, cap }

OptimizeRequest  { activityIds: string[] }
Assignment       { activityId, criterionId, points }
OptimizeResult   { total, assignments: Assignment[], sections: { id, name, earned, cap }[], unused: string[] }
```

## API

| Method | Path | Returns |
|---|---|---|
| GET | `/health` | `{ ok, source: "firestore" or "demo" }` |
| GET | `/activities` | `Activity[]` |
| GET | `/criteria` | `{ sections, criteria }` |
| POST | `/optimize` | `OptimizeResult` |

## Optimizer rules

- Each activity counts for **at most one** criterion, chosen from its own `options`.
- Points in a criterion cannot exceed that criterion's `cap`.
- Points in a section cannot exceed that section's `cap`.
- The total cannot exceed 100.
- If several assignments give the same total, use fewer activities. The same input must always give the same output.
- Method: one binary variable per (activity, option), one continuous variable per criterion for its capped points, then maximize the sum of the capped points.
- AI never calculates points and never picks a criterion.

Section and criterion caps live only in `criteria.json`. Until the team supplies the official HUST framework, use clearly fake values and set `"isPlaceholder": true` in that file. When it is true, the UI shows "Dữ liệu tiêu chí mẫu".

## Phases

### Phase 1: Framework (do this first)
- [ ] Git repo, `.gitignore` (`key.json`, `.env*` except `.env.example`, `.venv`, `node_modules`, `.next`)
- [ ] Backend with every route above. `/optimize` returns a hard-coded valid result.
- [ ] `db.py` with Firestore, an in-memory cache, and `DEMO_MODE`
- [ ] Small mock files in `backend/data/`: 12 activities, 5 sections, 10 criteria, 1 student
- [ ] Frontend with one page: activity list, "Xếp điểm" button, result panel
- [ ] The page calls the real backend through `lib/api.ts`, with loading, empty, and error states
- [ ] One passing pytest test and one passing Vitest test

**Done when:** with `DEMO_MODE=true`, clicking "Xếp điểm" in the browser shows the hard-coded result from FastAPI, and `pytest`, `npm run test`, and `npm run build` all pass.

### Phase 2: Optimizer
- [ ] Implement `optimizer.py` and connect it to `/optimize`
- [ ] Tests: no activity used twice, criterion cap, section cap, total of 100, empty input
- [ ] Compare with brute force on at least 50 random cases of up to 6 activities. Totals must match exactly.

### Phase 3: Real data
- [ ] Map hosted Firestore documents to `Activity` in `db.py`
- [ ] Save a copy to `backend/data/activities.json` for the demo
- [ ] Search and multi-select that stay fast with about 600 activities

### Phase 4: Polish and deploy
- [ ] Before/after view: the student's own assignment and the optimized one
- [ ] Check the page at 390 px wide
- [ ] Deploy both projects to Vercel and test the live URL on a phone

### Phase 5: Effort suggestions (only if time is left)
- [ ] Qwen returns JSON: `{ "effort": 1-5, "reason": "..." }`. Validate it with Pydantic.
- [ ] On invalid output, a timeout, or no API key, show "Chưa đánh giá". The app must keep working.
- [ ] Rank by points gained per effort, counting only points that still fit under the caps

## Design

- All interface text is in Vietnamese. Code, comments, and commits are in English.
- Mobile first. The total score is the largest thing on the page.
- Direction: a HUST student's score sheet. White paper, thin table rules, one deep red accent, tabular numbers.
- No gradients, glass effects, emoji icons, or marketing hero section.
- Do not use the HUST or iCTSV logo, or make the app look like an official school site.
- Footer: "Công cụ của sinh viên, không phải hệ thống chính thức của nhà trường."

## Safety

- Never commit, print, or paste the contents of `key.json` or any `.env` file.
- Never ask for, store, or log a student's HUST password, session token, or MSSV.
- Firestore is read-only for this app. Keep the cache: about 600 activities cost about 600 reads per full load.
- Use only mock student data in the demo.