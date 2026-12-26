import os
import time
from collections import defaultdict, deque

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

import db
import effort
import optimizer
import planner
from models import Activity, OptimizeRequest, OptimizeResult, Rubric, ScenarioPlan, ScenarioRequest, Student, Suggestion

app = FastAPI()

# Requests per minute per visitor for the routes that cost CPU or Gemini calls (/suggestions makes up to 10).
RATE_LIMITS = {"/optimize": 120, "/plan": 20, "/suggestions": 10}
_hits: dict[tuple[str, str], deque] = defaultdict(deque)


# Registered before strip_api_prefix, so it runs after it and sees the stripped path.
@app.middleware("http")
async def rate_limit(request, call_next):
    path = request.scope["path"]
    limit = RATE_LIMITS.get(path) if request.method == "POST" else None
    if limit:
        # Behind cloudflared the visitor is CF-Connecting-IP. Only trustworthy because the backend port is
        # bound to 127.0.0.1 in docker-compose.yml, so every outside request comes through the tunnel.
        ip = request.headers.get("cf-connecting-ip") or (request.client.host if request.client else "?")
        if len(_hits) > 10_000:
            _hits.clear()  # shortcut: forget everyone at 10k visitor/route pairs; use Redis if this ever gets busy
        q, now = _hits[(ip, path)], time.monotonic()
        while q and now - q[0] > 60:
            q.popleft()
        if len(q) >= limit:
            return JSONResponse({"detail": "Quá nhiều yêu cầu, thử lại sau một phút."}, 429, headers={"Retry-After": "60"})
        q.append(now)
    return await call_next(request)


# Firebase Hosting forwards /api/** to Cloud Run with the prefix kept; strip it so routes stay at the root.
@app.middleware("http")
async def strip_api_prefix(request, call_next):
    path = request.scope["path"]
    if path == "/api" or path.startswith("/api/"):
        request.scope["path"] = path[4:] or "/"
    return await call_next(request)

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"ok": True, "source": "demo" if db.demo_mode() else "firestore"}


@app.get("/activities", response_model=list[Activity])
def activities():
    return db.get_activities()


@app.get("/criteria", response_model=Rubric)
def criteria():
    return db.get_rubric()


@app.get("/student", response_model=Student)
def student():
    s = db.get_student()
    s.ownTotal = optimizer.evaluate(s.ownAssignments, db.get_rubric())
    return s


@app.post("/optimize", response_model=OptimizeResult)
def optimize(req: OptimizeRequest):
    try:
        return optimizer.optimize(req.activityIds, db.get_activities(), db.get_rubric(), req.pinned, req.manualCriteria)
    except ValueError as e:
        raise HTTPException(400, str(e))


@app.post("/suggestions", response_model=list[Suggestion])
def suggestions(req: OptimizeRequest):
    try:
        return effort.suggest(req.activityIds, list(db.get_activities()), db.get_rubric(), req.pinned, req.manualCriteria)
    except ValueError as e:
        raise HTTPException(400, str(e))


@app.post("/plan", response_model=ScenarioPlan)
def plan(req: ScenarioRequest):
    try:
        return planner.plan(
            req.completedActivityIds, req.upcomingActivityIds, list(db.get_activities()), db.get_rubric(),
            req.pinned, req.manualCriteria, max_new=req.maxNew, weights=req.weights, include_expired=req.includeExpired,
        )
    except ValueError as e:
        raise HTTPException(400, str(e))
