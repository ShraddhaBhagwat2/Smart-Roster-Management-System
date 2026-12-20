
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import date
from services.validation import check_minimum_staffing
import models
from database import get_db
from schemas import (
    DailyStaffingRuleCreate,
    DailyStaffingRuleResponse,
)
from routers import get_or_404, save


router = APIRouter(
    prefix="/api/daily-staffing-rules",
    tags=["Daily Staffing Rules"]
)


# ---------------- GET ALL DAILY STAFFING RULES ----------------

@router.get("/", response_model=list[DailyStaffingRuleResponse])
def get_daily_staffing_rules(db: Session = Depends(get_db)):
    return db.query(models.DailyStaffingRule).order_by(
        models.DailyStaffingRule.date,
        models.DailyStaffingRule.process_id
    ).all()


# ---------------- GET RULE BY ID ----------------

@router.get("/{rule_id}", response_model=DailyStaffingRuleResponse)
def get_daily_staffing_rule(
    rule_id: int,
    db: Session = Depends(get_db)
):
    return get_or_404(
        db,
        models.DailyStaffingRule,
        rule_id,
        "Daily staffing rule"
    )


# ---------------- CREATE DAILY STAFFING RULE ----------------

@router.post("/", response_model=DailyStaffingRuleResponse, status_code=201)
def create_daily_staffing_rule(
    rule_data: DailyStaffingRuleCreate,
    db: Session = Depends(get_db)
):
    process = get_or_404(
        db,
        models.Process,
        rule_data.process_id,
        "Process"
    )

    if not process.active:
        raise HTTPException(
            status_code=400,
            detail="Cannot create a staffing rule for an inactive process."
        )

    existing_rule = db.query(models.DailyStaffingRule).filter(
        models.DailyStaffingRule.process_id == rule_data.process_id,
        models.DailyStaffingRule.date == rule_data.date
    ).first()

    if existing_rule:
        raise HTTPException(
            status_code=409,
            detail="A daily staffing rule already exists for this process and date."
        )

    new_rule = models.DailyStaffingRule(**rule_data.model_dump())

    db.add(new_rule)
    save(db)
    db.refresh(new_rule)

    return new_rule


# ---------------- UPDATE DAILY STAFFING RULE ----------------

@router.put("/{rule_id}", response_model=DailyStaffingRuleResponse)
def update_daily_staffing_rule(
    rule_id: int,
    rule_data: DailyStaffingRuleCreate,
    db: Session = Depends(get_db)
):
    rule = get_or_404(
        db,
        models.DailyStaffingRule,
        rule_id,
        "Daily staffing rule"
    )

    process = get_or_404(
        db,
        models.Process,
        rule_data.process_id,
        "Process"
    )

    if not process.active:
        raise HTTPException(
            status_code=400,
            detail="Cannot assign a staffing rule to an inactive process."
        )

    duplicate = db.query(models.DailyStaffingRule).filter(
        models.DailyStaffingRule.process_id == rule_data.process_id,
        models.DailyStaffingRule.date == rule_data.date,
        models.DailyStaffingRule.id != rule_id
    ).first()

    if duplicate:
        raise HTTPException(
            status_code=409,
            detail="Another staffing rule already exists for this process and date."
        )

    for field, value in rule_data.model_dump().items():
        setattr(rule, field, value)

    save(db)
    db.refresh(rule)

    return rule


# ---------------- DELETE DAILY STAFFING RULE ----------------

@router.delete("/{rule_id}")
def delete_daily_staffing_rule(
    rule_id: int,
    db: Session = Depends(get_db)
):
    rule = get_or_404(
        db,
        models.DailyStaffingRule,
        rule_id,
        "Daily staffing rule"
    )

    db.delete(rule)
    save(db)

    return {
        "message": "Daily staffing rule deleted successfully."
    }
# ---------------- CHECK DAILY STAFFING STATUS ----------------

@router.get("/status/{process_id}/{allocation_date}")
def get_daily_staffing_status(
    process_id: int,
    allocation_date: date,
    db: Session = Depends(get_db)
):
    get_or_404(
        db,
        models.Process,
        process_id,
        "Process"
    )

    return check_minimum_staffing(
        db=db,
        process_id=process_id,
        allocation_date=allocation_date
    )