
import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, RefreshCw, CalendarDays } from "lucide-react";
import api from "../services/api";

const tabs = ["Working Rules", "Daily Staffing", "Holidays", "Leaves"];

const emptyWorking = {
  process_id: "",
  operating_mode: "EVERY_DAY",
  operating_days: [0, 1, 2, 3, 4, 5, 6],
  minimum_staff: 1,
  shift_start: "",
  shift_end: "",
};

const emptyStaffing = {
  process_id: "",
  date: "",
  minimum_staff: 1,
};

const emptyHoliday = {
  date: "",
  name: "",
};

const emptyLeave = {
  employee_id: "",
  start_date: "",
  end_date: "",
  leave_type: "PLANNED",
  status: "PENDING",
  reason: "",
};

const weekdays = [
  { label: "Mon", value: 0 },
  { label: "Tue", value: 1 },
  { label: "Wed", value: 2 },
  { label: "Thu", value: 3 },
  { label: "Fri", value: 4 },
  { label: "Sat", value: 5 },
  { label: "Sun", value: 6 },
];

export default function Rules() {
  const [activeTab, setActiveTab] = useState("Working Rules");

  const [rules, setRules] = useState([]);
  const [staffing, setStaffing] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [processes, setProcesses] = useState([]);
  const [employees, setEmployees] = useState([]);

  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");

  const [workingForm, setWorkingForm] = useState(emptyWorking);
  const [staffingForm, setStaffingForm] = useState(emptyStaffing);
  const [holidayForm, setHolidayForm] = useState(emptyHoliday);
  const [leaveForm, setLeaveForm] = useState(emptyLeave);

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [
        rulesRes,
        staffingRes,
        holidaysRes,
        leavesRes,
        processesRes,
        employeesRes,
      ] = await Promise.all([
        api.get("/working-rules/"),
        api.get("/daily-staffing-rules/"),
        api.get("/holidays/"),
        api.get("/leaves/"),
        api.get("/processes/"),
        api.get("/employees/"),
      ]);

      setRules(rulesRes.data);
      setStaffing(staffingRes.data);
      setHolidays(holidaysRes.data);
      setLeaves(leavesRes.data);
      setProcesses(processesRes.data);
      setEmployees(employeesRes.data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to load rules and availability data."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function openAdd() {
    setEditingId(null);
    setWorkingForm(emptyWorking);
    setStaffingForm(emptyStaffing);
    setHolidayForm(emptyHoliday);
    setLeaveForm(emptyLeave);
    setError("");
    setModalOpen(true);
  }

  function openEdit(item) {
    setEditingId(item.id);
    setError("");

    if (activeTab === "Working Rules") {
      setWorkingForm({
        process_id: item.process_id,
        operating_mode: item.operating_mode,
        operating_days: item.operating_days || [0, 1, 2, 3, 4, 5, 6],
        minimum_staff: item.minimum_staff,
        shift_start: item.shift_start || "",
        shift_end: item.shift_end || "",
      });
    }

    if (activeTab === "Daily Staffing") {
      setStaffingForm({
        process_id: item.process_id,
        date: item.date,
        minimum_staff: item.minimum_staff,
      });
    }

    if (activeTab === "Holidays") {
      setHolidayForm({
        date: item.date,
        name: item.name,
      });
    }

    if (activeTab === "Leaves") {
      setLeaveForm({
        employee_id: item.employee_id,
        start_date: item.start_date,
        end_date: item.end_date,
        leave_type: item.leave_type,
        status: item.status,
        reason: item.reason || "",
      });
    }

    setModalOpen(true);
  }

  function getEndpoint() {
    if (activeTab === "Working Rules") return "/working-rules/";
    if (activeTab === "Daily Staffing") return "/daily-staffing-rules/";
    if (activeTab === "Holidays") return "/holidays/";
    return "/leaves/";
  }

  function getFormData() {
    if (activeTab === "Working Rules") {
      return {
        ...workingForm,
        process_id: Number(workingForm.process_id),
        minimum_staff: Number(workingForm.minimum_staff),
        shift_start: workingForm.shift_start || null,
        shift_end: workingForm.shift_end || null,
      };
    }

    if (activeTab === "Daily Staffing") {
      return {
        ...staffingForm,
        process_id: Number(staffingForm.process_id),
        minimum_staff: Number(staffingForm.minimum_staff),
      };
    }

    if (activeTab === "Holidays") {
      return holidayForm;
    }

    return {
      ...leaveForm,
      employee_id: Number(leaveForm.employee_id),
    };
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    try {
      const endpoint = getEndpoint();
      const data = getFormData();

      if (editingId) {
        await api.put(`${endpoint}${editingId}`, data);
      } else {
        await api.post(endpoint, data);
      }

      setModalOpen(false);
      loadData();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to save. Please check the entered data."
      );
    }
  }

  async function handleDelete(id) {
    if (!window.confirm("Are you sure you want to delete this record?")) {
      return;
    }

    try {
      await api.delete(`${getEndpoint()}${id}`);
      loadData();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to delete this record."
      );
    }
  }

  function getProcessName(id) {
    return processes.find((p) => p.id === id)?.name || `Process ${id}`;
  }

  function getBrandName(processId) {
    const process = processes.find((p) => p.id === processId);
    return process
      ? `Brand ${process.brand_id}`
      : "-";
  }

  function getEmployeeName(id) {
    return employees.find((e) => e.id === id)?.name || `Employee ${id}`;
  }

  function renderTable() {
    let data = [];
    let columns = [];

    if (activeTab === "Working Rules") {
      data = rules;
      columns = [
        ["Process", (item) => getProcessName(item.process_id)],
        ["Operating Mode", (item) => item.operating_mode],
        ["Minimum Staff", (item) => item.minimum_staff],
        ["Shift", (item) =>
          item.shift_start && item.shift_end
            ? `${item.shift_start} - ${item.shift_end}`
            : "Not specified"],
      ];
    }

    if (activeTab === "Daily Staffing") {
      data = staffing;
      columns = [
        ["Process", (item) => getProcessName(item.process_id)],
        ["Date", (item) => item.date],
        ["Minimum Staff", (item) => item.minimum_staff],
      ];
    }

    if (activeTab === "Holidays") {
      data = holidays;
      columns = [
        ["Holiday", (item) => item.name],
        ["Date", (item) => item.date],
      ];
    }

    if (activeTab === "Leaves") {
      data = leaves;
      columns = [
        ["Employee", (item) => getEmployeeName(item.employee_id)],
        ["From", (item) => item.start_date],
        ["To", (item) => item.end_date],
        ["Type", (item) => item.leave_type],
        ["Status", (item) => item.status],
      ];
    }

    return (
      <div className="overflow-x-auto rounded-xl border border-gray-100 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              {columns.map(([title]) => (
                <th key={title} className="px-5 py-4">
                  {title}
                </th>
              ))}
              <th className="px-5 py-4 text-right">Actions</th>
            </tr>
          </thead>

          <tbody>
            {data.map((item) => (
              <tr key={item.id} className="border-t border-gray-100">
                {columns.map(([title, getter]) => (
                  <td key={title} className="px-5 py-4 text-gray-700">
                    {getter(item)}
                  </td>
                ))}

                <td className="px-5 py-4">
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => openEdit(item)}
                      className="rounded-lg p-2 text-purple-600 hover:bg-purple-50"
                    >
                      <Pencil size={16} />
                    </button>

                    <button
                      onClick={() => handleDelete(item.id)}
                      className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}

            {data.length === 0 && (
              <tr>
                <td
                  colSpan={columns.length + 1}
                  className="px-5 py-12 text-center text-gray-400"
                >
                  No records found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    );
  }

  function renderForm() {
    if (activeTab === "Working Rules") {
      return (
        <>
          <label className="text-sm font-medium">Process</label>
          <select
            required
            value={workingForm.process_id}
            onChange={(e) =>
              setWorkingForm({
                ...workingForm,
                process_id: e.target.value,
              })
            }
            className="w-full rounded-lg border p-3"
          >
            <option value="">Select process</option>
            {processes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} (Brand {p.brand_id})
              </option>
            ))}
          </select>

          <label className="text-sm font-medium">Operating Mode</label>
          <select
            value={workingForm.operating_mode}
            onChange={(e) =>
              setWorkingForm({
                ...workingForm,
                operating_mode: e.target.value,
              })
            }
            className="w-full rounded-lg border p-3"
          >
            <option value="EVERY_DAY">Every Day</option>
            <option value="EXCEPT_HOLIDAYS">Except Public Holidays</option>
            <option value="SUNDAY_HOLIDAY_OFF">Sunday & Holidays Off</option>
          </select>

          <label className="text-sm font-medium">Operating Days</label>
          <div className="flex flex-wrap gap-3">
            {weekdays.map((day) => (
              <label key={day.value} className="flex items-center gap-1 text-sm">
                <input
                  type="checkbox"
                  checked={workingForm.operating_days.includes(day.value)}
                  onChange={(e) => {
                    const days = e.target.checked
                      ? [...workingForm.operating_days, day.value]
                      : workingForm.operating_days.filter(
                          (d) => d !== day.value
                        );

                    setWorkingForm({
                      ...workingForm,
                      operating_days: days.sort(),
                    });
                  }}
                />
                {day.label}
              </label>
            ))}
          </div>

          <label className="text-sm font-medium">Minimum Staff</label>
          <input
            type="number"
            min="1"
            required
            value={workingForm.minimum_staff}
            onChange={(e) =>
              setWorkingForm({
                ...workingForm,
                minimum_staff: e.target.value,
              })
            }
            className="w-full rounded-lg border p-3"
          />

          <label className="text-sm font-medium">Shift Start (Optional)</label>
          <input
            type="time"
            value={workingForm.shift_start}
            onChange={(e) =>
              setWorkingForm({
                ...workingForm,
                shift_start: e.target.value,
              })
            }
            className="w-full rounded-lg border p-3"
          />

          <label className="text-sm font-medium">Shift End (Optional)</label>
          <input
            type="time"
            value={workingForm.shift_end}
            onChange={(e) =>
              setWorkingForm({
                ...workingForm,
                shift_end: e.target.value,
              })
            }
            className="w-full rounded-lg border p-3"
          />
        </>
      );
    }

    if (activeTab === "Daily Staffing") {
      return (
        <>
          <label className="text-sm font-medium">Process</label>
          <select
            required
            value={staffingForm.process_id}
            onChange={(e) =>
              setStaffingForm({
                ...staffingForm,
                process_id: e.target.value,
              })
            }
            className="w-full rounded-lg border p-3"
          >
            <option value="">Select process</option>
            {processes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} (Brand {p.brand_id})
              </option>
            ))}
          </select>

          <label className="text-sm font-medium">Date</label>
          <input
            type="date"
            required
            value={staffingForm.date}
            onChange={(e) =>
              setStaffingForm({
                ...staffingForm,
                date: e.target.value,
              })
            }
            className="w-full rounded-lg border p-3"
          />

          <label className="text-sm font-medium">Minimum Staff</label>
          <input
            type="number"
            min="1"
            required
            value={staffingForm.minimum_staff}
            onChange={(e) =>
              setStaffingForm({
                ...staffingForm,
                minimum_staff: e.target.value,
              })
            }
            className="w-full rounded-lg border p-3"
          />
        </>
      );
    }

    if (activeTab === "Holidays") {
      return (
        <>
          <label className="text-sm font-medium">Holiday Name</label>
          <input
            required
            value={holidayForm.name}
            onChange={(e) =>
              setHolidayForm({
                ...holidayForm,
                name: e.target.value,
              })
            }
            className="w-full rounded-lg border p-3"
          />

          <label className="text-sm font-medium">Date</label>
          <input
            type="date"
            required
            value={holidayForm.date}
            onChange={(e) =>
              setHolidayForm({
                ...holidayForm,
                date: e.target.value,
              })
            }
            className="w-full rounded-lg border p-3"
          />
        </>
      );
    }

    return (
      <>
        <label className="text-sm font-medium">Employee</label>
        <select
          required
          value={leaveForm.employee_id}
          onChange={(e) =>
            setLeaveForm({
              ...leaveForm,
              employee_id: e.target.value,
            })
          }
          className="w-full rounded-lg border p-3"
        >
          <option value="">Select employee</option>
          {employees.map((emp) => (
            <option key={emp.id} value={emp.id}>
              {emp.name}
            </option>
          ))}
        </select>

        <label className="text-sm font-medium">Start Date</label>
        <input
          type="date"
          required
          value={leaveForm.start_date}
          onChange={(e) =>
            setLeaveForm({
              ...leaveForm,
              start_date: e.target.value,
            })
          }
          className="w-full rounded-lg border p-3"
        />

        <label className="text-sm font-medium">End Date</label>
        <input
          type="date"
          required
          value={leaveForm.end_date}
          onChange={(e) =>
            setLeaveForm({
              ...leaveForm,
              end_date: e.target.value,
            })
          }
          className="w-full rounded-lg border p-3"
        />

        <label className="text-sm font-medium">Leave Type</label>
        <select
          value={leaveForm.leave_type}
          onChange={(e) =>
            setLeaveForm({
              ...leaveForm,
              leave_type: e.target.value,
            })
          }
          className="w-full rounded-lg border p-3"
        >
          <option value="PLANNED">Planned</option>
          <option value="COMP_OFF">Comp Off</option>
          <option value="SICK">Sick</option>
          <option value="EMERGENCY">Emergency</option>
        </select>

        <label className="text-sm font-medium">Status</label>
        <select
          value={leaveForm.status}
          onChange={(e) =>
            setLeaveForm({
              ...leaveForm,
              status: e.target.value,
            })
          }
          className="w-full rounded-lg border p-3"
        >
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>

        <label className="text-sm font-medium">Reason</label>
        <textarea
          value={leaveForm.reason}
          onChange={(e) =>
            setLeaveForm({
              ...leaveForm,
              reason: e.target.value,
            })
          }
          className="w-full rounded-lg border p-3"
          rows="3"
        />
      </>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">
            Rules & Availability
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Configure process calendars, staffing, holidays and employee leaves.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={loadData}
            className="flex items-center gap-2 rounded-lg border bg-white px-4 py-2.5 text-sm"
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          <button
            onClick={openAdd}
            className="flex items-center gap-2 rounded-lg bg-[#7565E8] px-4 py-2.5 text-sm text-white"
          >
            <Plus size={16} />
            Add Record
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 rounded-xl bg-white p-2 shadow-sm">
        {tabs.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`rounded-lg px-4 py-2.5 text-sm font-medium ${
              activeTab === tab
                ? "bg-[#7565E8] text-white"
                : "text-gray-600 hover:bg-gray-100"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-600">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl bg-white p-12 text-center text-gray-500">
          Loading data...
        </div>
      ) : (
        renderTable()
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-800">
                {editingId ? "Edit Record" : "Add Record"}
              </h2>

              <button
                onClick={() => setModalOpen(false)}
                className="text-gray-400 hover:text-gray-700"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {renderForm()}

              {error && (
                <p className="text-sm text-red-600">{error}</p>
              )}

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border px-4 py-2.5 text-sm"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="rounded-lg bg-[#7565E8] px-5 py-2.5 text-sm text-white"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
