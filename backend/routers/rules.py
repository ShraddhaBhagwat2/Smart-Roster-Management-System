
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

import models
from database import get_db
from schemas import WorkingRuleCreate, WorkingRuleResponse
from routers import get_or_404, save

router = APIRouter(prefix="/api/working-rules", tags=["Working Rules"])

ALLOWED_MODES = {
    "EVERY_DAY",
    "EXCEPT_HOLIDAYS",
    "SUNDAY_HOLIDAY_OFF",
}


def validate_rule(data):
    if data.operating_mode not in ALLOWED_MODES:
        raise HTTPException(
            status_code=400,
            detail=(
                "Invalid operating mode. Choose from "
                "EVERY_DAY, EXCEPT_HOLIDAYS, SUNDAY_HOLIDAY_OFF."
            )
        )

    if (
        data.shift_start is not None
        and data.shift_end is not None
        and data.shift_end <= data.shift_start
    ):
        raise HTTPException(
            status_code=400,
            detail="Shift end must be later than shift start."
        )


@router.get("/", response_model=list[WorkingRuleResponse])
def get_working_rules(db: Session = Depends(get_db)):
    return db.query(models.WorkingRule).order_by(
        models.WorkingRule.id
    ).all()


@router.get("/{rule_id}", response_model=WorkingRuleResponse)
def get_working_rule(rule_id: int, db: Session = Depends(get_db)):
    return get_or_404(db, models.WorkingRule, rule_id, "Working rule")


@router.post("/", response_model=WorkingRuleResponse, status_code=status.HTTP_201_CREATED)
def create_working_rule(data: WorkingRuleCreate, db: Session = Depends(get_db)):
    get_or_404(db, models.Process, data.process_id, "Process")
    validate_rule(data)

    existing = db.query(models.WorkingRule).filter_by(
        process_id=data.process_id
    ).first()

    if existing:
        raise HTTPException(
            status_code=409,
            detail="A working rule already exists for this process."
        )

    rule = models.WorkingRule(**data.model_dump())
    db.add(rule)
    save(db)
    db.refresh(rule)

    return rule


@router.put("/{rule_id}", response_model=WorkingRuleResponse)
def update_working_rule(
    rule_id: int,
    data: WorkingRuleCreate,
    db: Session = Depends(get_db)
):
    rule = get_or_404(db, models.WorkingRule, rule_id, "Working rule")

    get_or_404(db, models.Process, data.process_id, "Process")
    validate_rule(data)

    duplicate = db.query(models.WorkingRule).filter(
        models.WorkingRule.process_id == data.process_id,
        models.WorkingRule.id != rule_id
    ).first()

    if duplicate:
        raise HTTPException(
            status_code=409,
            detail="Another working rule already exists for this process."
        )

    for key, value in data.model_dump().items():
        setattr(rule, key, value)

    save(db)
    db.refresh(rule)

    return rule


@router.delete("/{rule_id}")
def delete_working_rule(rule_id: int, db: Session = Depends(get_db)):
    rule = get_or_404(db, models.WorkingRule, rule_id, "Working rule")

    db.delete(rule)
    save(db)

    return {"message": "Working rule deleted successfully."}
