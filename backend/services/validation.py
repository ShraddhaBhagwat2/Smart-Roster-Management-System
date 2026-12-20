
from datetime import date, time

from sqlalchemy.orm import Session

from models import (
    Employee,
    Brand,
    Process,
    Assignment,
    WorkingRule,
    Holiday,
    Leave,
    DailyStaffingRule,
    RosterAllocation,
)


# --------------------------------------------------
# 1. EMPLOYEE AVAILABILITY
# --------------------------------------------------

def get_employee_unavailability(db, employee_id, target_date):

    employee = db.query(Employee).filter(
        Employee.id == employee_id
    ).first()

    if not employee:
        return "Employee not found."

    if not employee.active:
        return "Employee is inactive."

    # Weekly off check
    weekly_off_days = employee.weekly_off_days or [
        employee.weekly_off_day
    ]

    if target_date.weekday() in weekly_off_days:
        return "Employee has a weekly off."

    # Leave check
    leaves = db.query(Leave).filter(
        Leave.employee_id == employee_id,
        Leave.start_date <= target_date,
        Leave.end_date >= target_date
    ).all()

    for leave in leaves:

        if leave.status == "REJECTED":
            continue

        if leave.leave_type == "PLANNED":
            return "Employee has planned leave."

        if leave.status == "APPROVED":
            if leave.leave_type == "COMP_OFF":
                return "Employee is on approved comp-off."

            return "Employee has approved leave."

    # Public holiday check
    holiday = db.query(Holiday).filter(
        Holiday.date == target_date
    ).first()

    if holiday and not employee.holiday_available:
        return "Employee is unavailable on public holidays."

    return None

# --------------------------------------------------
# 2. PROCESS OPERATING STATUS
# --------------------------------------------------

def is_process_operating(
    db: Session,
    process_id: int,
    check_date: date
):
    rule = (
        db.query(WorkingRule)
        .filter(WorkingRule.process_id == process_id)
        .first()
    )

    if not rule:
        return False

    operating_days = rule.operating_days or []

    if check_date.weekday() not in operating_days:
        return False

    operating_mode = (
        rule.operating_mode or "EVERY_DAY"
    ).upper()

    holiday = (
        db.query(Holiday)
        .filter(Holiday.date == check_date)
        .first()
    )

    is_sunday = check_date.weekday() == 6
    is_holiday = holiday is not None

    if operating_mode == "EVERY_DAY":
        return True

    elif operating_mode == "EXCEPT_HOLIDAYS":
        return not is_holiday

    elif operating_mode == "SUNDAY_HOLIDAY_OFF":
        return not is_sunday and not is_holiday

    return False


# --------------------------------------------------
# 3. ASSIGNMENT VALIDATION
# --------------------------------------------------

def validate_employee_assignment(
    db: Session,
    employee_id: int,
    brand_id: int,
    process_id: int
):
    employee = (
        db.query(Employee)
        .filter(Employee.id == employee_id)
        .first()
    )

    if not employee:
        return "Employee does not exist."

    if not employee.active:
        return "Employee is inactive."

    brand = (
        db.query(Brand)
        .filter(Brand.id == brand_id)
        .first()
    )

    if not brand:
        return "Brand does not exist."

    if not brand.active:
        return "Brand is inactive."

    process = (
        db.query(Process)
        .filter(Process.id == process_id)
        .first()
    )

    if not process:
        return "Process does not exist."

    if not process.active:
        return "Process is inactive."

    if process.brand_id != brand_id:
        return "Process does not belong to the selected brand."

    assignment = (
        db.query(Assignment)
        .filter(
            Assignment.employee_id == employee_id,
            Assignment.brand_id == brand_id,
            Assignment.process_id == process_id
        )
        .first()
    )

    if not assignment:
        return "Employee is not assigned to this brand and process."

    return None


# --------------------------------------------------
# 4. SHIFT OVERLAP VALIDATION
# --------------------------------------------------

def check_shift_overlap(
    db: Session,
    employee_id: int,
    allocation_date: date,
    shift_start: time,
    shift_end: time,
    exclude_allocation_id: int = None
):
    if shift_start is None and shift_end is None:
        return None

    if shift_start is None or shift_end is None:
        return "Both shift start and shift end times are required."

    if shift_end <= shift_start:
        return "Shift end time must be later than shift start time."

    query = (
        db.query(RosterAllocation)
        .filter(
            RosterAllocation.employee_id == employee_id,
            RosterAllocation.date == allocation_date
        )
    )

    if exclude_allocation_id is not None:
        query = query.filter(
            RosterAllocation.id != exclude_allocation_id
        )

    existing_allocations = query.all()

    for allocation in existing_allocations:

        existing_start = allocation.shift_start
        existing_end = allocation.shift_end

        if not existing_start or not existing_end:
            return (
                "Existing allocation has no shift timing. "
                "Cannot safely verify overlap."
            )

        overlaps = (
            shift_start < existing_end
            and shift_end > existing_start
        )

        if overlaps:
            return (
                "Employee already has an overlapping shift "
                "on this date."
            )

    return None


# --------------------------------------------------
# 5. DAILY MINIMUM STAFFING VALIDATION
# --------------------------------------------------

def check_minimum_staffing(
    db: Session,
    process_id: int,
    allocation_date: date
):
    daily_rule = (
        db.query(DailyStaffingRule)
        .filter(
            DailyStaffingRule.process_id == process_id,
            DailyStaffingRule.date == allocation_date
        )
        .first()
    )

    working_rule = (
        db.query(WorkingRule)
        .filter(WorkingRule.process_id == process_id)
        .first()
    )

    if daily_rule:
        required_staff = daily_rule.minimum_staff
    elif working_rule:
        required_staff = working_rule.minimum_staff
    else:
        required_staff = 1

    actual_staff = (
        db.query(RosterAllocation)
        .filter(
            RosterAllocation.process_id == process_id,
            RosterAllocation.date == allocation_date
        )
        .count()
    )

    return {
        "process_id": process_id,
        "date": allocation_date,
        "required_staff": required_staff,
        "actual_staff": actual_staff,
        "is_sufficient": actual_staff >= required_staff,
        "shortage": max(0, required_staff - actual_staff)
    }


# --------------------------------------------------
# 6. COMPLETE ALLOCATION VALIDATION
# --------------------------------------------------

def validate_roster_allocation(
    db: Session,
    employee_id: int,
    brand_id: int,
    process_id: int,
    allocation_date: date,
    shift_start: time = None,
    shift_end: time = None,
    exclude_allocation_id: int = None
):
    errors = []

    assignment_error = validate_employee_assignment(
        db,
        employee_id,
        brand_id,
        process_id
    )

    if assignment_error:
        errors.append(assignment_error)
        return errors

    if not is_process_operating(
        db,
        process_id,
        allocation_date
    ):
        errors.append(
            "The selected process is not operating on this date."
        )

    availability_error = get_employee_unavailability(
        db,
        employee_id,
        allocation_date
    )

    if availability_error:
        errors.append(availability_error)

    overlap_error = check_shift_overlap(
        db,
        employee_id,
        allocation_date,
        shift_start,
        shift_end,
        exclude_allocation_id
    )

    if overlap_error:
        errors.append(overlap_error)

    return errors
