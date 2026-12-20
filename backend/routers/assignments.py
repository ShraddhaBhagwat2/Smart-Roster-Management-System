from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

import models
from database import get_db
from schemas import AssignmentCreate, AssignmentResponse
from routers import get_or_404, save

router = APIRouter(prefix="/api/assignments", tags=["Assignments"])


def validate_assignment(db, employee_id, brand_id, process_id):
    get_or_404(db, models.Employee, employee_id, "Employee")
    get_or_404(db, models.Brand, brand_id, "Brand")

    process = get_or_404(db, models.Process, process_id, "Process")

    if process.brand_id != brand_id:
        raise HTTPException(
            status_code=400,
            detail="The selected process does not belong to this brand."
        )


@router.get("/", response_model=list[AssignmentResponse])
def get_assignments(db: Session = Depends(get_db)):
    return db.query(models.Assignment).order_by(
        models.Assignment.id
    ).all()


@router.get("/{assignment_id}", response_model=AssignmentResponse)
def get_assignment(assignment_id: int, db: Session = Depends(get_db)):
    return get_or_404(
        db, models.Assignment, assignment_id, "Assignment"
    )


@router.post("/", response_model=AssignmentResponse, status_code=status.HTTP_201_CREATED)
def create_assignment(data: AssignmentCreate, db: Session = Depends(get_db)):
    validate_assignment(
        db,
        data.employee_id,
        data.brand_id,
        data.process_id
    )

    assignment = models.Assignment(**data.model_dump())
    db.add(assignment)
    save(db)
    db.refresh(assignment)

    return assignment


@router.put("/{assignment_id}", response_model=AssignmentResponse)
def update_assignment(
    assignment_id: int,
    data: AssignmentCreate,
    db: Session = Depends(get_db)
):
    assignment = get_or_404(
        db, models.Assignment, assignment_id, "Assignment"
    )

    validate_assignment(
        db,
        data.employee_id,
        data.brand_id,
        data.process_id
    )

    for key, value in data.model_dump().items():
        setattr(assignment, key, value)

    save(db)
    db.refresh(assignment)

    return assignment


@router.delete("/{assignment_id}")
def delete_assignment(assignment_id: int, db: Session = Depends(get_db)):
    assignment = get_or_404(
        db, models.Assignment, assignment_id, "Assignment"
    )

    db.delete(assignment)
    save(db)

    return {"message": "Assignment deleted successfully."}