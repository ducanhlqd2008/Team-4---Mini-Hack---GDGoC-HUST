import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

import db
from models import Activity, CriteriaResponse, OptimizeRequest, OptimizeResult

app = FastAPI()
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


@app.post("/optimize", response_model=OptimizeResult)
def optimize(req: OptimizeRequest):
    # shortcut: hard-coded Phase 1 result; replaced by optimizer.py in Phase 2.
    return {
        "total": 13,
        "assignments": [
            {"activityId": "16125", "criterionId": "C1", "points": 5},
            {"activityId": "16071", "criterionId": "C7", "points": 8},
        ],
        "sections": [
            {"id": "S1", "name": "Mục mẫu 1 - Ý thức học tập", "earned": 5, "cap": 20},
            {"id": "S4", "name": "Mục mẫu 4 - Quan hệ cộng đồng", "earned": 8, "cap": 25},
        ],
        "unused": [i for i in req.activityIds if i not in ("16125", "16071")],
    }
