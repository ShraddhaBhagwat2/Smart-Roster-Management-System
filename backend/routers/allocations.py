
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models

from database import get_db

from schemas import (
    RosterAllocationCreate,
    RosterAllocationResponse,
)

from routers import get_or_404, save

from services.validation import (
    get_employee_unavailability,
    is_process_operating,
    validate_employee_assignment,
)


router = APIRouter(
    prefix="/api/roster-allocations",
    tags=["Roster Allocations"]
)


# --------------------------------------------------
# 1. VALIDATE SAME-DAY SHIFT COMPATIBILITY
# --------------------------------------------------

def validate_daily_schedule(
    db: Session,
    allocation_data: RosterAllocationCreate,
    exclude_allocation_id: Optional[int] = None
):
    """
    Allows multiple processes under the same brand
    when the employee has the same shift.

    Prevents overlapping responsibilities across
    different brands or incompatible shifts.
    """

    existing_query = db.query(
        models.RosterAllocation
    ).filter(
        models.RosterAllocation.employee_id
        == allocation_data.employee_id,

        models.RosterAllocation.date
        == allocation_data.date
    )

    if exclude_allocation_id is not None:

        existing_query = existing_query.filter(
            models.RosterAllocation.id
            != exclude_allocation_id
        )

    existing_allocations = existing_query.all()

    for existing in existing_allocations:

        # Same brand and same shift:
        # Multiple process responsibilities are allowed.
        if (
            existing.brand_id == allocation_data.brand_id
            and existing.shift_start == allocation_data.shift_start
            and existing.shift_end == allocation_data.shift_end
        ):
            continue

        # If timings are missing, compatibility cannot
        # be established for another responsibility.
        if (
            existing.shift_start is None
            or existing.shift_end is None
            or allocation_data.shift_start is None
            or allocation_data.shift_end is None
        ):
            raise HTTPException(
                status_code=400,
                detail=(
                    "Cannot assign this employee to another "
                    "responsibility on the same date because "
                    "compatible shift timings are not configured."
                )
            )

        # Check overlapping shifts.
        if (
            allocation_data.shift_start < existing.shift_end
            and allocation_data.shift_end > existing.shift_start
        ):
            raise HTTPException(
                status_code=400,
                detail=(
                    "Employee already has an overlapping "
                    "allocation on this date."
                )
            )


# --------------------------------------------------
# 2. COMPLETE ALLOCATION VALIDATION
# --------------------------------------------------

def validate_allocation(
    allocation_data: RosterAllocationCreate,
    db: Session,
    exclude_allocation_id: Optional[int] = None
):

    employee = get_or_404(
        db,
        models.Employee,
        allocation_data.employee_id,
        "Employee"
    )

    brand = get_or_404(
        db,
        models.Brand,
        allocation_data.brand_id,
        "Brand"
    )

    process = get_or_404(
        db,
        models.Process,
        allocation_data.process_id,
        "Process"
    )

    # ------------------------------------------
    # Active status
    # ------------------------------------------

    if not employee.active:

        raise HTTPException(
            status_code=400,
            detail="Cannot allocate work to an inactive employee."
        )

    if not brand.active:

        raise HTTPException(
            status_code=400,
            detail="Cannot allocate work under an inactive brand."
        )

    if not process.active:

        raise HTTPException(
            status_code=400,
            detail="Cannot allocate work under an inactive process."
        )

    # ------------------------------------------
    # Brand-process relationship
    # ------------------------------------------

    if process.brand_id != allocation_data.brand_id:

        raise HTTPException(
            status_code=400,
            detail=(
                "The selected process does not belong "
                "to the selected brand."
            )
        )

    # ------------------------------------------
    # Shift timing validation
    # ------------------------------------------

    shift_start = allocation_data.shift_start
    shift_end = allocation_data.shift_end

    if (shift_start is None) != (shift_end is None):

        raise HTTPException(
            status_code=400,
            detail=(
                "Both shift start and shift end "
                "must be configured together."
            )
        )

    if (
        shift_start is not None
        and shift_end is not None
        and shift_end <= shift_start
    ):

        raise HTTPException(
            status_code=400,
            detail="Shift end time must be later than shift start time."
        )

    # ------------------------------------------
    # Employee assignment validation
    # ------------------------------------------

    assignment_error = validate_employee_assignment(
        db,
        allocation_data.employee_id,
        allocation_data.brand_id,
        allocation_data.process_id
    )

    if assignment_error:

        raise HTTPException(
            status_code=400,
            detail=assignment_error
        )

    # ------------------------------------------
    # Process operating calendar
    # ------------------------------------------

    if not is_process_operating(
        db,
        allocation_data.process_id,
        allocation_data.date
    ):

        raise HTTPException(
            status_code=400,
            detail=(
                "This process is not scheduled to operate "
                "on the selected date."
            )
        )

    # ------------------------------------------
    # Employee availability
    # ------------------------------------------

    unavailability = get_employee_unavailability(
        db,
        allocation_data.employee_id,
        allocation_data.date
    )

    if unavailability:

        raise HTTPException(
            status_code=400,
            detail=unavailability
        )

    # ------------------------------------------
    # Same-day scheduling compatibility
    # ------------------------------------------

    validate_daily_schedule(
        db,
        allocation_data,
        exclude_allocation_id
    )

    return employee


# --------------------------------------------------
# 3. GET ALL ALLOCATIONS
# --------------------------------------------------

@router.get(
    "/",
    response_model=list[RosterAllocationResponse]
)
def get_allocations(
    employee_id: Optional[int] = None,
    brand_id: Optional[int] = None,
    process_id: Optional[int] = None,
    allocation_date: Optional[date] = None,
    db: Session = Depends(get_db)
):

    query = db.query(models.RosterAllocation)

    if employee_id is not None:

        query = query.filter(
            models.RosterAllocation.employee_id == employee_id
        )

    if brand_id is not None:

        query = query.filter(
            models.RosterAllocation.brand_id == brand_id
        )

    if process_id is not None:

        query = query.filter(
            models.RosterAllocation.process_id == process_id
        )

    if allocation_date is not None:

        query = query.filter(
            models.RosterAllocation.date == allocation_date
        )

    return query.order_by(
        models.RosterAllocation.date,
        models.RosterAllocation.employee_id
    ).all()


# --------------------------------------------------
# 4. GET ALLOCATION BY ID
# --------------------------------------------------

@router.get(
    "/{allocation_id}",
    response_model=RosterAllocationResponse
)
def get_allocation(
    allocation_id: int,
    db: Session = Depends(get_db)
):

    return get_or_404(
        db,
        models.RosterAllocation,
        allocation_id,
        "Roster allocation"
    )


# --------------------------------------------------
# 5. CREATE MANUAL ALLOCATION
# --------------------------------------------------

@router.post(
    "/",
    response_model=RosterAllocationResponse,
    status_code=201
)
def create_allocation(
    allocation_data: RosterAllocationCreate,
    db: Session = Depends(get_db)
):

    validate_allocation(
        allocation_data,
        db
    )

    # Check duplicate employee-process-date allocation.
    existing = db.query(
        models.RosterAllocation
    ).filter(
        models.RosterAllocation.employee_id
        == allocation_data.employee_id,

        models.RosterAllocation.date
        == allocation_data.date,

        models.RosterAllocation.process_id
        == allocation_data.process_id
    ).first()

    if existing:

        raise HTTPException(
            status_code=409,
            detail=(
                "This employee already has an allocation "
                "for this process on this date."
            )
        )

    new_allocation = models.RosterAllocation(
        **allocation_data.model_dump()
    )

    db.add(new_allocation)

    save(db)

    db.refresh(new_allocation)

    return new_allocation


# --------------------------------------------------
# 6. UPDATE MANUAL ALLOCATION
# --------------------------------------------------

@router.put(
    "/{allocation_id}",
    response_model=RosterAllocationResponse
)
def update_allocation(
    allocation_id: int,
    allocation_data: RosterAllocationCreate,
    db: Session = Depends(get_db)
):

    allocation = get_or_404(
        db,
        models.RosterAllocation,
        allocation_id,
        "Roster allocation"
    )

    validate_allocation(
        allocation_data,
        db,
        exclude_allocation_id=allocation_id
    )

    # Prevent duplicate allocations.
    duplicate = db.query(
        models.RosterAllocation
    ).filter(
        models.RosterAllocation.employee_id
        == allocation_data.employee_id,

        models.RosterAllocation.date
        == allocation_data.date,

        models.RosterAllocation.process_id
        == allocation_data.process_id,

        models.RosterAllocation.id
        != allocation_id
    ).first()

    if duplicate:

        raise HTTPException(
            status_code=409,
            detail=(
                "Another allocation already exists "
                "for this employee, process and date."
            )
        )

    # Apply updated values only after validation.
    for field, value in allocation_data.model_dump().items():

        setattr(allocation, field, value)

    save(db)

    db.refresh(allocation)

    return allocation


# --------------------------------------------------
# 7. DELETE ALLOCATION
# --------------------------------------------------

@router.delete("/{allocation_id}")
def delete_allocation(
    allocation_id: int,
    db: Session = Depends(get_db)
):

    allocation = get_or_404(
        db,
        models.RosterAllocation,
        allocation_id,
        "Roster allocation"
    )

    db.delete(allocation)

    save(db)

    return {
        "message": "Roster allocation deleted successfully."
    }
