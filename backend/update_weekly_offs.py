
from database import SessionLocal
from models import Employee


def update_weekly_offs():
    db = SessionLocal()

    try:
        employees = db.query(Employee).order_by(Employee.id).all()

        if len(employees) != 30:
            raise ValueError(
                f"Expected 30 employees, but found {len(employees)}. "
                "No changes were made."
            )

        for index, employee in enumerate(employees):
            weekly_off = index % 7

            employee.weekly_off_day = weekly_off
            employee.weekly_off_days = [weekly_off]

        db.commit()

        print("Weekly offs updated successfully!")

        for employee in employees:
            print(
                employee.name,
                "weekly_off_day:", employee.weekly_off_day,
                "weekly_off_days:", employee.weekly_off_days
            )

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    update_weekly_offs()
