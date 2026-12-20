from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

import models
from database import get_db
from schemas import EmployeeCreate, EmployeeResponse
from routers import get_or_404, save

router = APIRouter(prefix="/api/employees", tags=["Employees"])


@router.get("/", response_model=list[EmployeeResponse])
def get_employees(db: Session = Depends(get_db)):
    return db.query(models.Employee).order_by(models.Employee.id).all()


@router.get("/{employee_id}", response_model=EmployeeResponse)
def get_employee(employee_id: int, db: Session = Depends(get_db)):
    return get_or_404(db, models.Employee, employee_id, "Employee")


@router.post("/", response_model=EmployeeResponse, status_code=status.HTTP_201_CREATED)
def create_employee(data: EmployeeCreate, db: Session = Depends(get_db)):
    values = data.model_dump()

    if values["pod_id"] is not None:
        get_or_404(db, models.Pod, values["pod_id"], "Pod")

    employee = models.Employee(**values)
    db.add(employee)
    save(db)
    db.refresh(employee)

    return employee


@router.put("/{employee_id}", response_model=EmployeeResponse)
def update_employee(
    employee_id: int,
    data: EmployeeCreate,
    db: Session = Depends(get_db)
):
    employee = get_or_404(db, models.Employee, employee_id, "Employee")
    values = data.model_dump()

    if values["pod_id"] is not None:
        get_or_404(db, models.Pod, values["pod_id"], "Pod")

    for key, value in values.items():
        setattr(employee, key, value)

    save(db)
    db.refresh(employee)

    return employee


@router.delete("/{employee_id}")
def delete_employee(employee_id: int, db: Session = Depends(get_db)):
    employee = get_or_404(db, models.Employee, employee_id, "Employee")

    has_assignments = db.query(models.Assignment).filter_by(
        employee_id=employee_id
    ).first()

    has_leaves = db.query(models.Leave).filter_by(
        employee_id=employee_id
    ).first()

    has_roster = db.query(models.RosterEntry).filter_by(
        employee_id=employee_id
    ).first()

    if has_assignments or has_leaves or has_roster:
        raise HTTPException(
            status_code=409,
            detail="Employee has existing records. Deactivate the employee instead."
        )

    db.delete(employee)
    save(db)

    return {"message": "Employee deleted successfully."}