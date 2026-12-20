from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

import models
from database import get_db
from schemas import ProcessCreate, ProcessResponse
from routers import get_or_404, save

router = APIRouter(prefix="/api/processes", tags=["Processes"])


@router.get("/", response_model=list[ProcessResponse])
def get_processes(db: Session = Depends(get_db)):
    return db.query(models.Process).order_by(models.Process.id).all()


@router.get("/{process_id}", response_model=ProcessResponse)
def get_process(process_id: int, db: Session = Depends(get_db)):
    return get_or_404(db, models.Process, process_id, "Process")


@router.post("/", response_model=ProcessResponse, status_code=status.HTTP_201_CREATED)
def create_process(data: ProcessCreate, db: Session = Depends(get_db)):
    get_or_404(db, models.Brand, data.brand_id, "Brand")

    process = models.Process(**data.model_dump())
    db.add(process)
    save(db)
    db.refresh(process)

    return process


@router.put("/{process_id}", response_model=ProcessResponse)
def update_process(
    process_id: int,
    data: ProcessCreate,
    db: Session = Depends(get_db)
):
    process = get_or_404(db, models.Process, process_id, "Process")
    get_or_404(db, models.Brand, data.brand_id, "Brand")

    if data.brand_id != process.brand_id:
        if db.query(models.Assignment).filter_by(process_id=process_id).first():
            raise HTTPException(
                status_code=409,
                detail="Remove or update existing assignments before changing this process's brand."
            )

    for key, value in data.model_dump().items():
        setattr(process, key, value)

    save(db)
    db.refresh(process)

    return process


@router.delete("/{process_id}")
def delete_process(process_id: int, db: Session = Depends(get_db)):
    process = get_or_404(db, models.Process, process_id, "Process")

    if db.query(models.Assignment).filter_by(process_id=process_id).first():
        raise HTTPException(
            status_code=409,
            detail="Remove employee assignments before deleting this process."
        )

    if db.query(models.RosterEntry).filter_by(process_id=process_id).first():
        raise HTTPException(
            status_code=409,
            detail="This process is referenced in roster entries."
        )

    rule = db.query(models.WorkingRule).filter_by(
        process_id=process_id
    ).first()

    if rule:
        db.delete(rule)

    db.delete(process)
    save(db)

    return {"message": "Process deleted successfully."}