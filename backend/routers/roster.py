from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models
from database import get_db
from schemas import RosterEntryResponse
from routers import get_or_404
from fastapi import HTTPException
from services.roster_engine import generate_monthly_roster
router = APIRouter(prefix="/api/roster", tags=["Roster"])


@router.get("/", response_model=list[RosterEntryResponse])
def get_roster(db: Session = Depends(get_db)):
    return db.query(models.RosterEntry).order_by(
        models.RosterEntry.date,
        models.RosterEntry.employee_id
    ).all()


@router.get("/employee/{employee_id}", response_model=list[RosterEntryResponse])
def get_employee_roster(
    employee_id: int,
    db: Session = Depends(get_db)
):
    get_or_404(db, models.Employee, employee_id, "Employee")

    return db.query(models.RosterEntry).filter_by(
        employee_id=employee_id
    ).order_by(models.RosterEntry.date).all()


@router.get("/month/{year}/{month}", response_model=list[RosterEntryResponse])
def get_monthly_roster(
    year: int,
    month: int,
    db: Session = Depends(get_db)
):
    if month < 1 or month > 12:
        raise HTTPException(
            status_code=400,
            detail="Month must be between 1 and 12."
        )

    start_date = date(year, month, 1)

    if month == 12:
        end_date = date(year + 1, 1, 1)
    else:
        end_date = date(year, month + 1, 1)

    return db.query(models.RosterEntry).filter(
        models.RosterEntry.date >= start_date,
        models.RosterEntry.date < end_date
    ).order_by(
        models.RosterEntry.date,
        models.RosterEntry.employee_id
    ).all()

@router.post("/generate/{year}/{month}")
def generate_roster(
    year: int,
    month: int,
    replace_existing: bool = False,
    db: Session = Depends(get_db)
):
    """
    Generate monthly roster for the selected year and month.
    """

    if month < 1 or month > 12:
        raise HTTPException(
            status_code=400,
            detail="Month must be between 1 and 12."
        )

    try:
        result = generate_monthly_roster(
            db=db,
            year=year,
            month=month,
            replace_existing=replace_existing
        )

        return result

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc)
        )

    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Roster generation failed: {str(exc)}"
        )
