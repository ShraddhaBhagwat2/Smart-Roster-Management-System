from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

import models
from database import get_db
from schemas import HolidayCreate, HolidayResponse
from routers import get_or_404, save

router = APIRouter(prefix="/api/holidays", tags=["Public Holidays"])


@router.get("/", response_model=list[HolidayResponse])
def get_holidays(db: Session = Depends(get_db)):
    return db.query(models.Holiday).order_by(
        models.Holiday.date
    ).all()


@router.get("/{holiday_id}", response_model=HolidayResponse)
def get_holiday(holiday_id: int, db: Session = Depends(get_db)):
    return get_or_404(db, models.Holiday, holiday_id, "Holiday")


@router.post("/", response_model=HolidayResponse, status_code=status.HTTP_201_CREATED)
def create_holiday(data: HolidayCreate, db: Session = Depends(get_db)):
    holiday = models.Holiday(**data.model_dump())
    db.add(holiday)
    save(db)
    db.refresh(holiday)

    return holiday


@router.put("/{holiday_id}", response_model=HolidayResponse)
def update_holiday(
    holiday_id: int,
    data: HolidayCreate,
    db: Session = Depends(get_db)
):
    holiday = get_or_404(db, models.Holiday, holiday_id, "Holiday")

    for key, value in data.model_dump().items():
        setattr(holiday, key, value)

    save(db)
    db.refresh(holiday)

    return holiday


@router.delete("/{holiday_id}")
def delete_holiday(holiday_id: int, db: Session = Depends(get_db)):
    holiday = get_or_404(db, models.Holiday, holiday_id, "Holiday")

    db.delete(holiday)
    save(db)

    return {"message": "Holiday deleted successfully."}