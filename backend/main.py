import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

import db
import effort
import optimizer
from models import Activity, CriteriaResponse, OptimizeRequest, OptimizeResult, Student, Suggestion

app = FastAPI()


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


@app.get("/criteria", response_model=CriteriaResponse)
def criteria():
    return db.get_criteria()


@app.get("/student", response_model=Student)
def student():
    s, c = db.get_student(), db.get_criteria()
    s.ownTotal = optimizer.evaluate(s.ownAssignments, c.criteria, c.sections)
    return s


@app.post("/optimize", response_model=OptimizeResult)
def optimize(req: OptimizeRequest):
    c = db.get_criteria()
    return optimizer.optimize(req.activityIds, list(db.get_activities()), c.criteria, c.sections)


@app.post("/suggestions", response_model=list[Suggestion])
def suggestions(req: OptimizeRequest):
    c = db.get_criteria()
    return effort.suggest(req.activityIds, list(db.get_activities()), c.criteria, c.sections)
