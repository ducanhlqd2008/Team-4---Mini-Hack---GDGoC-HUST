import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

import db
import optimizer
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
    c = db.get_criteria()
    return optimizer.optimize(req.activityIds, list(db.get_activities()), c.criteria, c.sections)
