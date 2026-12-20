
import re
from datetime import date, time
from typing import Optional

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)


# ---------------- POD ----------------

class PodCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    lead_name: str = Field(min_length=1, max_length=100)

    @field_validator("name", "lead_name")
    @classmethod
    def clean_text(cls, value):
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be empty.")
        return value


class PodResponse(PodCreate):
    id: int
    model_config = ConfigDict(from_attributes=True)


# ---------------- EMPLOYEE ----------------

class EmployeeCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    email: str = Field(min_length=1, max_length=150)
    role: str = Field(default="Agent", min_length=1, max_length=50)
    pod_id: Optional[int] = Field(default=None, ge=1)

    weekly_off_day: int = Field(default=6, ge=0, le=6)
    weekly_off_days: list[int] = Field(default_factory=lambda: [6])

    holiday_available: bool = False
    active: bool = True

    @field_validator("name", "role")
    @classmethod
    def clean_text(cls, value):
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be empty.")
        return value

    @field_validator("email")
    @classmethod
    def validate_email(cls, value):
        value = value.strip().lower()

        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value):
            raise ValueError("Enter a valid email address.")

        return value

    @field_validator("weekly_off_days")
    @classmethod
    def validate_weekly_off_days(cls, days):
        if not days:
            raise ValueError("At least one weekly off day is required.")

        if any(day < 0 or day > 6 for day in days):
            raise ValueError("Weekly off days must be between 0 and 6.")

        if len(days) != len(set(days)):
            raise ValueError("Duplicate weekly off days are not allowed.")

        return days


class EmployeeResponse(EmployeeCreate):
    id: int
    model_config = ConfigDict(from_attributes=True)


# ---------------- BRAND ----------------

class BrandCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: Optional[str] = None
    active: bool = True

    @field_validator("name")
    @classmethod
    def clean_name(cls, value):
        value = value.strip()
        if not value:
            raise ValueError("Brand name cannot be empty.")
        return value

    @field_validator("description")
    @classmethod
    def clean_description(cls, value):
        if value is not None:
            value = value.strip()
            return value or None
        return value


class BrandResponse(BrandCreate):
    id: int
    model_config = ConfigDict(from_attributes=True)


# ---------------- PROCESS ----------------

class ProcessCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    brand_id: int = Field(ge=1)
    active: bool = True

    @field_validator("name")
    @classmethod
    def clean_name(cls, value):
        value = value.strip()
        if not value:
            raise ValueError("Process name cannot be empty.")
        return value


class ProcessResponse(ProcessCreate):
    id: int
    model_config = ConfigDict(from_attributes=True)


# ---------------- ASSIGNMENT ----------------

class AssignmentCreate(BaseModel):
    employee_id: int = Field(ge=1)
    brand_id: int = Field(ge=1)
    process_id: int = Field(ge=1)
    is_backup: bool = False


class AssignmentResponse(AssignmentCreate):
    id: int
    model_config = ConfigDict(from_attributes=True)


# ---------------- WORKING RULE ----------------

class WorkingRuleCreate(BaseModel):
    process_id: int = Field(ge=1)

    operating_mode: str = "EVERY_DAY"

    operating_days: list[int] = Field(
        default_factory=lambda: [0, 1, 2, 3, 4, 5, 6]
    )

    minimum_staff: int = Field(default=1, ge=1)
    shift_start: Optional[time] = None
    shift_end: Optional[time] = None

    @field_validator("operating_mode")
    @classmethod
    def validate_operating_mode(cls, value):
        value = value.strip().upper()

        allowed_modes = {
            "EVERY_DAY",
            "EXCEPT_HOLIDAYS",
            "SUNDAY_HOLIDAY_OFF",
        }

        if value not in allowed_modes:
            raise ValueError(
                "Invalid operating mode. Allowed modes: "
                "EVERY_DAY, EXCEPT_HOLIDAYS, SUNDAY_HOLIDAY_OFF."
            )

        return value

    @field_validator("operating_days")
    @classmethod
    def validate_operating_days(cls, days):
        if not days:
            raise ValueError("At least one operating day is required.")

        if any(day < 0 or day > 6 for day in days):
            raise ValueError("Operating days must be between 0 and 6.")

        if len(days) != len(set(days)):
            raise ValueError("Duplicate operating days are not allowed.")

        return days

    @model_validator(mode="after")
    def validate_shifts(self):
        if (self.shift_start is None) != (self.shift_end is None):
            raise ValueError(
                "Both shift start and shift end must be provided together."
            )

        if (
            self.shift_start is not None
            and self.shift_end is not None
            and self.shift_end <= self.shift_start
        ):
            raise ValueError("Shift end must be later than shift start.")

        return self


class WorkingRuleResponse(WorkingRuleCreate):
    id: int
    model_config = ConfigDict(from_attributes=True)


# ---------------- DAILY STAFFING RULE ----------------

class DailyStaffingRuleCreate(BaseModel):
    process_id: int = Field(ge=1)
    date: date
    minimum_staff: int = Field(default=1, ge=1)


class DailyStaffingRuleResponse(DailyStaffingRuleCreate):
    id: int
    model_config = ConfigDict(from_attributes=True)


# ---------------- HOLIDAY ----------------

class HolidayCreate(BaseModel):
    date: date
    name: str = Field(min_length=1, max_length=100)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value):
        value = value.strip()
        if not value:
            raise ValueError("Holiday name cannot be empty.")
        return value


class HolidayResponse(HolidayCreate):
    id: int
    model_config = ConfigDict(from_attributes=True)


# ---------------- LEAVE ----------------

class LeaveCreate(BaseModel):
    employee_id: int = Field(ge=1)
    start_date: date
    end_date: date

    leave_type: str = "PLANNED"
    status: str = "PENDING"
    reason: Optional[str] = None

    @field_validator("leave_type")
    @classmethod
    def validate_leave_type(cls, value):
        value = value.strip().upper()

        allowed_types = {
            "PLANNED",
            "COMP_OFF",
            "SICK",
            "EMERGENCY",
        }

        if value not in allowed_types:
            raise ValueError("Invalid leave type.")

        return value

    @field_validator("status")
    @classmethod
    def validate_leave_status(cls, value):
        value = value.strip().upper()

        allowed_statuses = {
            "PENDING",
            "APPROVED",
            "REJECTED",
        }

        if value not in allowed_statuses:
            raise ValueError("Invalid leave status.")

        return value

    @field_validator("reason")
    @classmethod
    def clean_reason(cls, value):
        if value is not None:
            value = value.strip()
            return value or None
        return value

    @model_validator(mode="after")
    def validate_leave_dates(self):
        if self.end_date < self.start_date:
            raise ValueError(
                "Leave end date cannot be earlier than start date."
            )

        return self


class LeaveResponse(LeaveCreate):
    id: int
    model_config = ConfigDict(from_attributes=True)


# ---------------- ROSTER ENTRY ----------------

class RosterEntryResponse(BaseModel):
    id: int
    employee_id: int
    date: date
    status: str
    brand_id: Optional[int] = None
    process_id: Optional[int] = None
    note: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


# ---------------- ROSTER ALLOCATION ----------------

class RosterAllocationCreate(BaseModel):
    employee_id: int = Field(ge=1)
    date: date
    brand_id: int = Field(ge=1)
    process_id: int = Field(ge=1)

    shift_start: Optional[time] = None
    shift_end: Optional[time] = None

    @model_validator(mode="after")
    def validate_shifts(self):
        if (self.shift_start is None) != (self.shift_end is None):
            raise ValueError(
                "Both shift start and shift end must be provided together."
            )

        if (
            self.shift_start is not None
            and self.shift_end is not None
            and self.shift_end <= self.shift_start
        ):
            raise ValueError("Shift end must be later than shift start.")

        return self


class RosterAllocationResponse(RosterAllocationCreate):
    id: int
    model_config = ConfigDict(from_attributes=True)
