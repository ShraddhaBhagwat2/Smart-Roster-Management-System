
from database import SessionLocal
from models import (
    Pod,
    Employee,
    Brand,
    Process,
    Assignment,
    WorkingRule,
)


def seed_database():

    db = SessionLocal()

    try:

        # Prevent duplicate sample data
        if db.query(Employee).first():
            print("Sample data already exists.")
            return

        # ---------------- PODS ----------------

        pods = []

        for i in range(1, 6):

            pod = Pod(
                name=f"Pod {i}",
                lead_name=f"Team Lead {i}"
            )

            db.add(pod)
            pods.append(pod)

        db.flush()

        # ---------------- EMPLOYEES ----------------

        employees = []

        for i in range(1, 31):

            weekly_off = (i - 1) % 7

            employee = Employee(
                name=f"Employee {i}",
                email=f"employee{i}@example.com",
                role="Agent",
                pod_id=pods[(i - 1) % 5].id,

                # Keep both fields consistent
                weekly_off_day=weekly_off,
                weekly_off_days=[weekly_off],

                holiday_available=(i % 3 == 0),
                active=True
            )

            db.add(employee)
            employees.append(employee)

        db.flush()

        # ---------------- BRANDS ----------------

        processes = [
            "Customer Support",
            "Abandoned Cart Conversion",
            "NDR Management"
        ]

        brands = []

        for i in range(1, 21):

            brand = Brand(
                name=f"Brand {i}",
                description=f"Sample D2C brand {i}",
                active=True
            )

            db.add(brand)
            brands.append(brand)

        db.flush()

        # ---------------- PROCESSES ----------------

        all_processes = []

        for brand in brands:

            brand_processes = []

            for process_name in processes:

                process = Process(
                    name=process_name,
                    brand_id=brand.id,
                    active=True
                )

                db.add(process)
                brand_processes.append(process)

            all_processes.append(brand_processes)

        db.flush()

        # ---------------- ASSIGNMENTS ----------------

        # Brands 1-16 are single-resource brands.
        # One employee handles all their processes.

        for brand_index in range(16):

            employee = employees[brand_index]

            for process in all_processes[brand_index]:

                assignment = Assignment(
                    employee_id=employee.id,
                    brand_id=brands[brand_index].id,
                    process_id=process.id
                )

                db.add(assignment)

        # Brands 17-20 are multi-resource brands.

        for brand_index in range(16, 20):

            employee_start = 16 + (
                (brand_index - 16) * 3
            )

            for process_index, process in enumerate(
                all_processes[brand_index]
            ):

                employee = employees[
                    employee_start + process_index
                ]

                assignment = Assignment(
                    employee_id=employee.id,
                    brand_id=brands[brand_index].id,
                    process_id=process.id
                )

                db.add(assignment)

        # ---------------- OVERLAPPING COVERAGE ----------------

        # Brand 20 Customer Support has two employees.

        extra_assignment = Assignment(
            employee_id=employees[28].id,
            brand_id=brands[19].id,
            process_id=all_processes[19][0].id,
            is_backup=True
        )

        db.add(extra_assignment)

        # ---------------- WORKING RULES ----------------

        for brand_processes in all_processes:

            for process in brand_processes:

                rule = WorkingRule(
                    process_id=process.id,
                    operating_mode="EVERY_DAY",
                    minimum_staff=1
                )

                db.add(rule)

        db.commit()

        print("Sample database created successfully!")
        print("30 employees")
        print("5 pods")
        print("20 brands")
        print("60 processes")

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    seed_database()
