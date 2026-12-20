from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

import models
from database import get_db
from schemas import LeaveCreate, LeaveResponse
from routers import get_or_404, save

router = APIRouter(prefix="/api/leaves", tags=["Leaves"])

ALLOWED_TYPES = {
    "PLANNED",
    "COMP_OFF",
    "SICK",
    "EMERGENCY"
}

ALLOWED_STATUSES = {
    "PENDING",
    "APPROVED",
    "REJECTED"
}


def validate_leave(data):
    if data.end_date < data.start_date:
        raise HTTPException(
            status_code=400,
            detail="End date cannot be earlier than start date."
        )

    if data.leave_type not in ALLOWED_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Invalid leave type."
        )

    if data.status not in ALLOWED_STATUSES:
        raise HTTPException(
            status_code=400,
            detail="Invalid leave status."
        )


@router.get("/", response_model=list[LeaveResponse])
def get_leaves(db: Session = Depends(get_db)):
    return db.query(models.Leave).order_by(
        models.Leave.start_date
    ).all()


@router.get("/{leave_id}", response_model=LeaveResponse)
def get_leave(leave_id: int, db: Session = Depends(get_db)):
    return get_or_404(db, models.Leave, leave_id, "Leave")


@router.post("/", response_model=LeaveResponse, status_code=status.HTTP_201_CREATED)
def create_leave(data: LeaveCreate, db: Session = Depends(get_db)):
    get_or_404(db, models.Employee, data.employee_id, "Employee")
    validate_leave(data)

    leave = models.Leave(**data.model_dump())
    db.add(leave)
    save(db)
    db.refresh(leave)

    return leave


@router.put("/{leave_id}", response_model=LeaveResponse)
def update_leave(
    leave_id: int,
    data: LeaveCreate,
    db: Session = Depends(get_db)
):
    leave = get_or_404(db, models.Leave, leave_id, "Leave")

    get_or_404(db, models.Employee, data.employee_id, "Employee")
    validate_leave(data)

    for key, value in data.model_dump().items():
        setattr(leave, key, value)

    save(db)
    db.refresh(leave)

    return leave


@router.delete("/{leave_id}")
def delete_leave(leave_id: int, db: Session = Depends(get_db)):
    leave = get_or_404(db, models.Leave, leave_id, "Leave")

    db.delete(leave)
    save(db)

    return {"message": "Leave deleted successfully."}