
import calendar
from datetime import date, timedelta

from sqlalchemy.orm import Session

from models import (
    Employee,
    Process,
    Assignment,
    WorkingRule,
    DailyStaffingRule,
    RosterAllocation,
)

from services.validation import (
    get_employee_unavailability,
    is_process_operating,
    validate_employee_assignment,
)


# --------------------------------------------------
# SAME-DAY EMPLOYEE SCHEDULING VALIDATION
# --------------------------------------------------

def can_assign_employee_today(
    employee_id,
    brand_id,
    shift_start,
    shift_end,
    daily_schedule,
):
    """
    Allows an employee to handle multiple processes
    of the same brand during the same shift.

    Prevents overlapping responsibilities across
    different brands.

    Different shifts are allowed only when their
    timings are configured and do not overlap.
    """

    existing_assignments = daily_schedule.get(employee_id, [])

    for existing in existing_assignments:

        existing_brand_id = existing["brand_id"]
        existing_start = existing["shift_start"]
        existing_end = existing["shift_end"]

        # Same brand + exact same shift:
        # Multiple process responsibilities are allowed.
        if (
            existing_brand_id == brand_id
            and existing_start == shift_start
            and existing_end == shift_end
        ):
            continue

        # Cannot verify compatibility if shift timings
        # are missing for either responsibility.
        if (
            shift_start is None
            or shift_end is None
            or existing_start is None
            or existing_end is None
        ):
            return (
                False,
                "Cannot verify same-day responsibilities because shift timings are not configured."
            )

        # Check whether the shifts overlap.
        if (
            shift_start < existing_end
            and shift_end > existing_start
        ):
            return (
                False,
                "Employee already has an overlapping shift on this date."
            )

    return True, None


# --------------------------------------------------
# MONTHLY ROSTER GENERATION
# --------------------------------------------------

def generate_monthly_roster(
    db: Session,
    year: int,
    month: int,
    replace_existing: bool = False,
):

    if month < 1 or month > 12:
        raise ValueError("Month must be between 1 and 12.")

    first_day = date(year, month, 1)

    last_day = date(
        year,
        month,
        calendar.monthrange(year, month)[1]
    )

    try:

        # --------------------------------------------------
        # 1. CHECK EXISTING ROSTER
        # --------------------------------------------------

        existing_allocations = db.query(
            RosterAllocation
        ).filter(
            RosterAllocation.date >= first_day,
            RosterAllocation.date <= last_day
        ).all()

        if existing_allocations and not replace_existing:

            return {
                "success": False,
                "message": (
                    "Roster already exists for this month. "
                    "Set replace_existing=true to regenerate it."
                ),
                "year": year,
                "month": month,
                "allocations_created": 0,
                "conflict_count": 0,
                "coverage_gap_count": 0,
                "conflicts": [],
                "coverage_gaps": [],
            }

        # --------------------------------------------------
        # 2. REMOVE EXISTING MONTHLY ROSTER IF REQUESTED
        # --------------------------------------------------

        if replace_existing:
            db.query(RosterAllocation).filter(
                RosterAllocation.date >= first_day,
                RosterAllocation.date <= last_day
            ).delete(synchronize_session="fetch")

            db.flush()

        # --------------------------------------------------
        # 3. LOAD DATABASE DATA
        # --------------------------------------------------

        employees = db.query(Employee).filter(
            Employee.active == True
        ).all()

        processes = db.query(Process).filter(
            Process.active == True
        ).order_by(Process.id).all()

        assignments = db.query(Assignment).all()

        working_rules = db.query(WorkingRule).all()

        daily_rules = db.query(
            DailyStaffingRule
        ).filter(
            DailyStaffingRule.date >= first_day,
            DailyStaffingRule.date <= last_day
        ).all()

        employee_by_id = {
            employee.id: employee
            for employee in employees
        }

        rule_by_process = {
            rule.process_id: rule
            for rule in working_rules
        }

        daily_rule_map = {
            (rule.process_id, rule.date): rule.minimum_staff
            for rule in daily_rules
        }

        # --------------------------------------------------
        # 4. GROUP PRIMARY AND BACKUP ASSIGNMENTS
        # --------------------------------------------------

        primary_assignments = {}
        backup_assignments = {}

        for assignment in assignments:

            if assignment.is_backup:

                backup_assignments.setdefault(
                    assignment.process_id, []
                ).append(assignment.employee_id)

            else:

                primary_assignments.setdefault(
                    assignment.process_id, []
                ).append(assignment.employee_id)

        # --------------------------------------------------
        # 5. INITIALIZE TRACKING
        # --------------------------------------------------

        allocations_created = 0

        conflicts = []
        coverage_gaps = []

        employee_workload = {
            employee.id: 0
            for employee in employees
        }

        # Stores employee responsibilities for each date.
        #
        # Structure:
        # {
        #     employee_id: [
        #         {
        #             "brand_id": ...,
        #             "shift_start": ...,
        #             "shift_end": ...
        #         }
        #     ]
        # }

        # --------------------------------------------------
        # 6. GENERATE ROSTER DAY BY DAY
        # --------------------------------------------------

        current_date = first_day

        while current_date <= last_day:

            daily_schedule = {}

            for process in processes:

                rule = rule_by_process.get(process.id)

                # ------------------------------------------
                # Check working rule
                # ------------------------------------------

                if rule is None:

                    conflicts.append({
                        "date": str(current_date),
                        "process_id": process.id,
                        "message": "No working rule configured for this process."
                    })

                    continue

                # ------------------------------------------
                # Check process operating calendar
                # ------------------------------------------

                if not is_process_operating(
                    db,
                    process.id,
                    current_date
                ):
                    continue

                # ------------------------------------------
                # Determine minimum staffing
                # ------------------------------------------

                required_staff = daily_rule_map.get(
                    (process.id, current_date),
                    rule.minimum_staff
                )

                required_staff = max(1, required_staff)

                # ------------------------------------------
                # Validate shift timings
                # ------------------------------------------

                shift_start = rule.shift_start
                shift_end = rule.shift_end

                if (shift_start is None) != (shift_end is None):

                    conflicts.append({
                        "date": str(current_date),
                        "process_id": process.id,
                        "message": (
                            "Both shift start and shift end "
                            "must be configured together."
                        )
                    })

                    continue

                if (
                    shift_start is not None
                    and shift_end is not None
                    and shift_end <= shift_start
                ):

                    conflicts.append({
                        "date": str(current_date),
                        "process_id": process.id,
                        "message": "Invalid shift timings."
                    })

                    continue

                # ------------------------------------------
                # Get assigned employees
                # ------------------------------------------

                primary_ids = list(dict.fromkeys(
                    primary_assignments.get(process.id, [])
                ))

                backup_ids = list(dict.fromkeys(
                    backup_assignments.get(process.id, [])
                ))

                # An employee must not appear in both lists.
                backup_ids = [
                    employee_id
                    for employee_id in backup_ids
                    if employee_id not in primary_ids
                ]

                available_primary = []
                available_backup = []

                employee_issues = []

                # ------------------------------------------
                # Validate primary and backup employees
                # ------------------------------------------

                for employee_id in primary_ids + backup_ids:

                    employee = employee_by_id.get(employee_id)

                    if employee is None:

                        employee_issues.append({
                            "employee_id": employee_id,
                            "reason": "Employee does not exist or is inactive."
                        })

                        continue

                    # Check weekly offs, leaves and holidays.
                    unavailability = get_employee_unavailability(
                        db,
                        employee_id,
                        current_date
                    )

                    if unavailability:

                        employee_issues.append({
                            "employee_id": employee_id,
                            "reason": unavailability
                        })

                        continue

                    # Verify the employee is assigned to this process.
                    assignment_error = validate_employee_assignment(
                        db,
                        employee_id,
                        process.brand_id,
                        process.id
                    )

                    if assignment_error:

                        employee_issues.append({
                            "employee_id": employee_id,
                            "reason": assignment_error
                        })

                        continue

                    # Check compatibility with other responsibilities
                    # already allocated to this employee today.
                    can_assign, reason = can_assign_employee_today(
                        employee_id,
                        process.brand_id,
                        shift_start,
                        shift_end,
                        daily_schedule
                    )

                    if not can_assign:

                        employee_issues.append({
                            "employee_id": employee_id,
                            "reason": reason
                        })

                        continue

                    if employee_id in primary_ids:
                        available_primary.append(employee_id)

                    else:
                        available_backup.append(employee_id)

                # ------------------------------------------
                # Sort by workload for fair distribution
                # ------------------------------------------

                available_primary.sort(
                    key=lambda employee_id: (
                        employee_workload[employee_id],
                        employee_id
                    )
                )

                available_backup.sort(
                    key=lambda employee_id: (
                        employee_workload[employee_id],
                        employee_id
                    )
                )

                # ------------------------------------------
                # Select primary employees first
                # ------------------------------------------

                selected_employees = available_primary[
                    :required_staff
                ]

                # Use backups only when primary employees
                # cannot satisfy the staffing requirement.
                remaining_staff = (
                    required_staff - len(selected_employees)
                )

                if remaining_staff > 0:

                    selected_employees.extend(
                        available_backup[:remaining_staff]
                    )

                # ------------------------------------------
                # Create allocations
                # ------------------------------------------

                for employee_id in selected_employees:

                    allocation = RosterAllocation(
                        employee_id=employee_id,
                        date=current_date,
                        brand_id=process.brand_id,
                        process_id=process.id,
                        shift_start=shift_start,
                        shift_end=shift_end
                    )

                    db.add(allocation)
                    db.flush()

                    allocations_created += 1

                    employee_workload[employee_id] += 1

                    daily_schedule.setdefault(
                        employee_id, []
                    ).append({
                        "brand_id": process.brand_id,
                        "shift_start": shift_start,
                        "shift_end": shift_end
                    })

                # ------------------------------------------
                # Detect coverage gaps
                # ------------------------------------------

                assigned_staff = len(selected_employees)

                if assigned_staff < required_staff:

                    shortage = required_staff - assigned_staff

                    coverage_gaps.append({

                        "date": str(current_date),

                        "brand_id": process.brand_id,

                        "process_id": process.id,

                        "required_staff": required_staff,

                        "assigned_staff": assigned_staff,

                        "shortage": shortage,

                        "employee_issues": employee_issues,

                        "message": (
                            f"Required {required_staff} employee(s), "
                            f"but only {assigned_staff} available."
                        )
                    })

            current_date += timedelta(days=1)

        # --------------------------------------------------
        # 7. SAVE GENERATED ROSTER
        # --------------------------------------------------

        db.commit()

        message = "Monthly roster generation completed."

        if coverage_gaps or conflicts:
            message = (
                "Monthly roster generated, but scheduling issues "
                "were detected. Review the conflicts and coverage gaps."
            )

        return {

            "success": True,

            "message": message,

            "year": year,

            "month": month,

            "allocations_created": allocations_created,

            "conflict_count": len(conflicts),

            "coverage_gap_count": len(coverage_gaps),

            "conflicts": conflicts,

            "coverage_gaps": coverage_gaps,
        }

    except Exception:

        db.rollback()
        raise
