# Architecture

```mermaid
flowchart TD
    U[Browser: phone or laptop] --> FE

    subgraph FE[Frontend: Next.js static export on Firebase Hosting]
        P[app/page.tsx] --> API[lib/api.ts]
    end

    API -->|HTTPS via Cloudflare Tunnel| BE

    subgraph BE[Backend: FastAPI, runs locally on the team laptop]
        M[main.py: routes] --> O[optimizer.py: MILP, HiGHS]
        M --> PL[planner.py: /plan]
        M --> E[effort.py: /suggestions]
        PL --> O
        E --> O
        M --> D[db.py: cached reads]
    end

    D -->|read only| FS[(Cloud Firestore: activities)]
    D -->|DEMO_MODE| J[(backend/data/*.json: activities, rubric 2026.1, mapping, mock student)]
    E -->|effort 1-5 only| G[Gemini API, free tier]
```

- The backend runs locally on the team laptop (`DEMO_MODE=true uvicorn main:app`) and is reached through a Cloudflare Tunnel. Cloud Run is not used.
- AI is used in one place: `effort.py` asks Gemini for an effort score. Points and criteria come only from the MILP.
- No student data is stored on the server; the student's choices stay in the browser and are sent with each request.
