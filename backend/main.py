
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

import models
from database import engine, get_db

from models import (
    Employee,
    Pod,
    Brand,
    Process,
    Assignment,
    WorkingRule,
    DailyStaffingRule,
    RosterAllocation,
    Holiday,
    Leave,
    RosterEntry,
)

from routers import (
    employees,
    pods,
    brands,
    processes,
    assignments,
    rules,
    leaves,
    holidays,
    roster,
    daily_staffing,
    allocations,
)


# ---------------- DATABASE ----------------

models.Base.metadata.create_all(bind=engine)


# ---------------- FASTAPI APP ----------------

app = FastAPI(
    title="Smart Roster Management System",
    description="DataStraw Tech Internship Assessment",
    version="1.0.0"
)


# ---------------- CORS ----------------

# ---------------- CORS ----------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://smart-roster-management-system-wine.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------- ROUTERS ----------------

app.include_router(employees.router)
app.include_router(pods.router)
app.include_router(brands.router)
app.include_router(processes.router)
app.include_router(assignments.router)
app.include_router(rules.router)
app.include_router(leaves.router)
app.include_router(holidays.router)
app.include_router(roster.router)

# Stage 3 routers
app.include_router(daily_staffing.router)
app.include_router(allocations.router)


# ---------------- HOME ----------------

@app.get("/")
def home():
    return {
        "message": "Smart Roster Management System API",
        "status": "running",
        "docs": "/docs"
    }


# ---------------- HEALTH ----------------

@app.get("/api/health")
def health():
    return {
        "status": "healthy",
        "database": "connected"
    }


# ---------------- DASHBOARD SUMMARY ----------------

@app.get("/api/dashboard/summary")
def dashboard_summary(db: Session = Depends(get_db)):
    return {
        "employees": db.query(Employee).count(),

        "active_employees": db.query(Employee).filter(
            Employee.active == True
        ).count(),

        "pods": db.query(Pod).count(),
        "brands": db.query(Brand).count(),
        "processes": db.query(Process).count(),
        "assignments": db.query(Assignment).count(),
        "working_rules": db.query(WorkingRule).count(),

        "daily_staffing_rules": db.query(
            DailyStaffingRule
        ).count(),

        "roster_allocations": db.query(
            RosterAllocation
        ).count(),

        "holidays": db.query(Holiday).count(),
        "leaves": db.query(Leave).count(),
        "roster_entries": db.query(RosterEntry).count(),
    }
