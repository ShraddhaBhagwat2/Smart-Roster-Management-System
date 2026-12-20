
from sqlalchemy import (
    Column,
    Integer,
    String,
    Boolean,
    ForeignKey,
    Date,
    Time,
    UniqueConstraint,
    CheckConstraint, JSON
)

from sqlalchemy.orm import relationship
from database import Base


# ---------------- POD ----------------

class Pod(Base):
    __tablename__ = "pods"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False)
    lead_name = Column(String(100), nullable=False)

    employees = relationship("Employee", back_populates="pod")


# ---------------- EMPLOYEE ----------------

class Employee(Base):
    __tablename__ = "employees"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(150), unique=True, nullable=False)

    role = Column(String(50), default="Agent")
    pod_id = Column(Integer, ForeignKey("pods.id"))

    active = Column(Boolean, default=True)

    # Monday=0, Tuesday=1 ... Sunday=6
    weekly_off_day = Column(Integer, default=6)
    weekly_off_days = Column(JSON, default=lambda: [6])

    # Whether employee can be scheduled on holidays
    holiday_available = Column(Boolean, default=False)

    pod = relationship("Pod", back_populates="employees")

    assignments = relationship(
        "Assignment",
        back_populates="employee",
        cascade="all, delete-orphan"
    )

    roster_entries = relationship(
        "RosterEntry",
        back_populates="employee",
        cascade="all, delete-orphan"
    )

    leaves = relationship(
        "Leave",
        back_populates="employee",
        cascade="all, delete-orphan"
    )

    __table_args__ = (
        CheckConstraint(
            "weekly_off_day >= 0 AND weekly_off_day <= 6",
            name="valid_weekly_off_day"
        ),
    )


# ---------------- BRAND ----------------

class Brand(Base):
    __tablename__ = "brands"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False)
    description = Column(String(300))

    active = Column(Boolean, default=True)

    processes = relationship(
        "Process",
        back_populates="brand",
        cascade="all, delete-orphan"
    )


# ---------------- PROCESS ----------------

class Process(Base):
    __tablename__ = "processes"

    id = Column(Integer, primary_key=True, index=True)

    name = Column(String(100), nullable=False)
    brand_id = Column(Integer, ForeignKey("brands.id"))

    active = Column(Boolean, default=True)

    brand = relationship("Brand", back_populates="processes")

    assignments = relationship(
        "Assignment",
        back_populates="process",
        cascade="all, delete-orphan"
    )

    working_rule = relationship(
        "WorkingRule",
        back_populates="process",
        uselist=False,
        cascade="all, delete-orphan"
    )

    __table_args__ = (
        UniqueConstraint(
            "brand_id",
            "name",
            name="unique_brand_process"
        ),
    )


# ---------------- ASSIGNMENT ----------------

class Assignment(Base):
    __tablename__ = "assignments"

    id = Column(Integer, primary_key=True, index=True)

    employee_id = Column(
        Integer,
        ForeignKey("employees.id"),
        nullable=False
    )

    brand_id = Column(
        Integer,
        ForeignKey("brands.id"),
        nullable=False
    )

    process_id = Column(
        Integer,
        ForeignKey("processes.id"),
        nullable=False
    )

    # Whether this employee can act as backup
    is_backup = Column(Boolean, default=False)

    employee = relationship(
        "Employee",
        back_populates="assignments"
    )

    process = relationship(
        "Process",
        back_populates="assignments"
    )

    __table_args__ = (
        UniqueConstraint(
            "employee_id",
            "process_id",
            name="unique_employee_process_assignment"
        ),
    )


# ---------------- WORKING RULE ----------------

class WorkingRule(Base):
    __tablename__ = "working_rules"

    id = Column(Integer, primary_key=True, index=True)

    process_id = Column(
        Integer,
        ForeignKey("processes.id"),
        unique=True,
        nullable=False
    )

    # EVERY_DAY
    # EXCEPT_HOLIDAYS
    # SUNDAY_HOLIDAY_OFF

    operating_mode = Column(
        String(50),
        default="EVERY_DAY",
        nullable=False
    )
    operating_days = Column(
    JSON,
    default=lambda: [0, 1, 2, 3, 4, 5, 6]
    )
    minimum_staff = Column(Integer, default=1)

    shift_start = Column(Time, nullable=True)
    shift_end = Column(Time, nullable=True)

    process = relationship(
        "Process",
        back_populates="working_rule"
    )

    __table_args__ = (
        CheckConstraint(
            "minimum_staff >= 1",
            name="minimum_staff_positive"
        ),
    )


# ---------------- HOLIDAY ----------------

class Holiday(Base):
    __tablename__ = "holidays"

    id = Column(Integer, primary_key=True, index=True)

    date = Column(Date, unique=True, nullable=False)
    name = Column(String(100), nullable=False)


# ---------------- LEAVE ----------------

class Leave(Base):
    __tablename__ = "leaves"

    id = Column(Integer, primary_key=True, index=True)

    employee_id = Column(
        Integer,
        ForeignKey("employees.id"),
        nullable=False
    )

    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=False)

    # PLANNED, APPROVED, COMP_OFF
    leave_type = Column(String(50), default="PLANNED")

    # PENDING, APPROVED, REJECTED
    status = Column(String(50), default="PENDING")

    reason = Column(String(300), nullable=True)

    employee = relationship(
        "Employee",
        back_populates="leaves"
    )


# ---------------- ROSTER ENTRY ----------------

class RosterEntry(Base):
    __tablename__ = "roster_entries"

    id = Column(Integer, primary_key=True, index=True)

    employee_id = Column(
        Integer,
        ForeignKey("employees.id"),
        nullable=False
    )

    date = Column(Date, nullable=False)

    # WORKING, WEEKLY_OFF, HOLIDAY,
    # LEAVE, COMP_OFF

    status = Column(String(50), nullable=False)

    brand_id = Column(
        Integer,
        ForeignKey("brands.id"),
        nullable=True
    )

    process_id = Column(
        Integer,
        ForeignKey("processes.id"),
        nullable=True
    )

    note = Column(String(300), nullable=True)

    employee = relationship(
        "Employee",
        back_populates="roster_entries"
    )

    __table_args__ = (
        UniqueConstraint(
            "employee_id",
            "date",
            name="unique_employee_roster_date"
        ),
    )
class DailyStaffingRule(Base):
    __tablename__ = "daily_staffing_rules"

    id = Column(Integer, primary_key=True, index=True)
    process_id = Column(Integer, ForeignKey("processes.id"), nullable=False)
    date = Column(Date, nullable=False)
    minimum_staff = Column(Integer, nullable=False, default=1)

    __table_args__ = (
        UniqueConstraint(
            "process_id",
            "date",
            name="unique_process_staffing_date"
        ),
        CheckConstraint(
            "minimum_staff >= 1",
            name="daily_minimum_staff_positive"
        ),
    )

class RosterAllocation(Base):
    __tablename__ = "roster_allocations"

    id = Column(Integer, primary_key=True, index=True)

    employee_id = Column(
        Integer,
        ForeignKey("employees.id"),
        nullable=False
    )

    date = Column(Date, nullable=False)

    brand_id = Column(
        Integer,
        ForeignKey("brands.id"),
        nullable=False
    )

    process_id = Column(
        Integer,
        ForeignKey("processes.id"),
        nullable=False
    )

    shift_start = Column(Time, nullable=True)
    shift_end = Column(Time, nullable=True)

    __table_args__ = (
        UniqueConstraint(
            "employee_id",
            "date",
            "process_id",
            name="unique_employee_date_process"
        ),
    )