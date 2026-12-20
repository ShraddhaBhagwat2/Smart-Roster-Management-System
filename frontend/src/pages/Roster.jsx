
import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  RefreshCw,
  Search,
  Plus,
  Pencil,
  Trash2,
  AlertTriangle,
  CheckCircle,
  X,
} from "lucide-react";

import api from "../services/api";

export default function Roster() {
  const [allocations, setAllocations] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [brands, setBrands] = useState([]);
  const [processes, setProcesses] = useState([]);
  const [assignments, setAssignments] = useState([]);

  const [year, setYear] = useState(2027);
  const [month, setMonth] = useState(1);
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [modalError, setModalError] = useState("");

  const [generationResult, setGenerationResult] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const emptyForm = {
    employee_id: "",
    date: "",
    brand_id: "",
    process_id: "",
    shift_start: "",
    shift_end: "",
  };

  const [form, setForm] = useState(emptyForm);

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [
        allocationRes,
        employeeRes,
        brandRes,
        processRes,
        assignmentRes,
      ] = await Promise.all([
        api.get("/roster-allocations/"),
        api.get("/employees/"),
        api.get("/brands/"),
        api.get("/processes/"),
        api.get("/assignments/"),
      ]);

      setAllocations(allocationRes.data);
      setEmployees(employeeRes.data);
      setBrands(brandRes.data);
      setProcesses(processRes.data);
      setAssignments(assignmentRes.data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Failed to load roster data. Check the backend server."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const monthlyAllocations = useMemo(() => {
    return allocations.filter((item) => {
      const allocationDate = new Date(item.date + "T00:00:00");

      return (
        allocationDate.getFullYear() === Number(year) &&
        allocationDate.getMonth() + 1 === Number(month)
      );
    });
  }, [allocations, year, month]);

  const filteredAllocations = useMemo(() => {
    const query = search.toLowerCase();

    return monthlyAllocations.filter((item) => {
      const employee = employees.find(
        (emp) => emp.id === item.employee_id
      );

      const brand = brands.find(
        (b) => b.id === item.brand_id
      );

      const process = processes.find(
        (p) => p.id === item.process_id
      );

      return (
        String(item.employee_id).includes(query) ||
        employee?.name?.toLowerCase().includes(query) ||
        brand?.name?.toLowerCase().includes(query) ||
        process?.name?.toLowerCase().includes(query) ||
        item.date.includes(query)
      );
    });
  }, [monthlyAllocations, search, employees, brands, processes]);

  const availableProcesses = processes.filter(
    (process) => String(process.brand_id) === form.brand_id
  );

  const availableEmployees = employees.filter((employee) => {
    const isActive = employee.active !== false;

    const hasAssignment = assignments.some(
      (assignment) =>
        String(assignment.employee_id) === String(employee.id) &&
        String(assignment.brand_id) === form.brand_id &&
        String(assignment.process_id) === form.process_id
    );

    return isActive && hasAssignment;
  });

  function getEmployeeName(id) {
    return employees.find((emp) => emp.id === id)?.name || `Employee ${id}`;
  }

  function getBrandName(id) {
    return brands.find((brand) => brand.id === id)?.name || `Brand ${id}`;
  }

  function getProcessName(id) {
    return processes.find((process) => process.id === id)?.name || `Process ${id}`;
  }

  async function generateRoster() {
    const confirmGenerate = window.confirm(
      `Generate roster for ${month}/${year}? Existing allocations may be replaced.`
    );

    if (!confirmGenerate) return;

    setGenerating(true);
    setError("");
    setGenerationResult(null);

    try {
      const response = await api.post(
        `/roster/generate/${year}/${month}?replace_existing=true`
      );

      setGenerationResult(response.data);
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Roster generation failed."
      );
    } finally {
      setGenerating(false);
    }
  }

  function openAddModal() {
    setEditingId(null);
    setModalError("");

    setForm({
      ...emptyForm,
      date: `${year}-${String(month).padStart(2, "0")}-01`,
    });

    setModalOpen(true);
  }

  function openEditModal(item) {
    setEditingId(item.id);
    setModalError("");

    setForm({
      employee_id: String(item.employee_id),
      date: item.date,
      brand_id: String(item.brand_id),
      process_id: String(item.process_id),
      shift_start: item.shift_start || "",
      shift_end: item.shift_end || "",
    });

    setModalOpen(true);
  }

  function updateForm(field, value) {
    setModalError("");

    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function saveAllocation(e) {
    e.preventDefault();
    setModalError("");

    if (!form.employee_id || !form.brand_id || !form.process_id) {
      setModalError("Please select an employee, brand and process.");
      return;
    }

    const validAssignment = assignments.some(
      (assignment) =>
        String(assignment.employee_id) === form.employee_id &&
        String(assignment.brand_id) === form.brand_id &&
        String(assignment.process_id) === form.process_id
    );

    if (!validAssignment) {
      setModalError(
        "This employee is not assigned to the selected brand and process."
      );
      return;
    }

    const payload = {
      employee_id: Number(form.employee_id),
      date: form.date,
      brand_id: Number(form.brand_id),
      process_id: Number(form.process_id),
      shift_start: form.shift_start || null,
      shift_end: form.shift_end || null,
    };

    try {
      if (editingId) {
        await api.put(`/roster-allocations/${editingId}`, payload);
      } else {
        await api.post("/roster-allocations/", payload);
      }

      setModalOpen(false);
      setForm(emptyForm);
      setModalError("");
      await loadData();
    } catch (err) {
      const detail = err.response?.data?.detail;

      setModalError(
        typeof detail === "string"
          ? detail
          : "Unable to save allocation. Please check the scheduling rules."
      );
    }
  }

  async function deleteAllocation(id) {
    if (!window.confirm("Delete this roster allocation?")) return;

    setError("");

    try {
      await api.delete(`/roster-allocations/${id}`);
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to delete allocation."
      );
    }
  }

  const monthName = new Date(year, month - 1).toLocaleString("en-IN", {
    month: "long",
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">
            Roster Management
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Generate, review and manage employee schedules.
          </p>
        </div>

        <button
          onClick={generateRoster}
          disabled={generating}
          className="flex items-center justify-center gap-2 rounded-lg bg-[#7565E8] px-5 py-3 text-sm font-semibold text-white hover:bg-[#6554D6] disabled:opacity-60"
        >
          <RefreshCw size={17} className={generating ? "animate-spin" : ""} />
          {generating ? "Generating..." : "Generate Monthly Roster"}
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertTriangle size={20} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">Something went wrong</p>
            <p className="mt-1">{error}</p>
          </div>
        </div>
      )}

      {generationResult && (
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 font-semibold text-gray-800">
            <CheckCircle size={19} className="text-green-600" />
            Roster generation completed
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-lg bg-gray-50 p-4">
              <p className="text-sm text-gray-500">Allocations Created</p>
              <p className="mt-1 text-2xl font-bold text-gray-800">
                {generationResult.allocations_created ?? 0}
              </p>
            </div>

            <div className="rounded-lg bg-orange-50 p-4">
              <p className="text-sm text-orange-600">Conflicts</p>
              <p className="mt-1 text-2xl font-bold text-orange-700">
                {generationResult.conflict_count ?? 0}
              </p>
            </div>

            <div className="rounded-lg bg-red-50 p-4">
              <p className="text-sm text-red-600">Coverage Gaps</p>
              <p className="mt-1 text-2xl font-bold text-red-700">
                {generationResult.coverage_gap_count ?? 0}
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm text-gray-500">
            Generation may complete even when scheduling conflicts or coverage
            gaps are detected. Review these issues before finalizing the roster.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Employees</p>
          <p className="mt-2 text-2xl font-bold text-gray-800">
            {employees.length}
          </p>
        </div>

        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Monthly Allocations</p>
          <p className="mt-2 text-2xl font-bold text-gray-800">
            {monthlyAllocations.length}
          </p>
        </div>

        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Selected Month</p>
          <p className="mt-2 text-2xl font-bold text-gray-800">
            {monthName} {year}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-gray-100 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 border-b border-gray-100 p-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <CalendarDays className="text-[#7565E8]" size={20} />

            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#7565E8]"
            >
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {new Date(2027, i).toLocaleString("en-IN", {
                    month: "long",
                  })}
                </option>
              ))}
            </select>

            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#7565E8]"
            >
              {[2026, 2027, 2028].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search roster..."
                className="w-full rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#7565E8] sm:w-60"
              />
            </div>

            <button
              onClick={openAddModal}
              className="flex items-center justify-center gap-2 rounded-lg bg-[#7565E8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6554D6]"
            >
              <Plus size={17} />
              Add Allocation
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left">
            <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-5 py-4">Employee</th>
                <th className="px-5 py-4">Date</th>
                <th className="px-5 py-4">Brand</th>
                <th className="px-5 py-4">Process</th>
                <th className="px-5 py-4">Shift</th>
                <th className="px-5 py-4">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan="6" className="px-5 py-12 text-center text-gray-500">
                    Loading roster...
                  </td>
                </tr>
              ) : filteredAllocations.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-5 py-12 text-center text-gray-500">
                    No roster allocations found for this month.
                  </td>
                </tr>
              ) : (
                filteredAllocations.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="px-5 py-4 text-sm font-medium text-gray-800">
                      {getEmployeeName(item.employee_id)}
                    </td>

                    <td className="px-5 py-4 text-sm text-gray-600">
                      {item.date}
                    </td>

                    <td className="px-5 py-4 text-sm text-gray-600">
                      {getBrandName(item.brand_id)}
                    </td>

                    <td className="px-5 py-4 text-sm text-gray-600">
                      {getProcessName(item.process_id)}
                    </td>

                    <td className="px-5 py-4 text-sm text-gray-600">
                      {item.shift_start && item.shift_end
                        ? `${item.shift_start} - ${item.shift_end}`
                        : "Default Shift"}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openEditModal(item)}
                          className="rounded-lg p-2 text-gray-500 hover:bg-purple-50 hover:text-[#7565E8]"
                          title="Edit allocation"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          onClick={() => deleteAllocation(item.id)}
                          className="rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                          title="Delete allocation"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-gray-100 px-5 py-4 text-sm text-gray-500">
          Showing {filteredAllocations.length} allocations for {monthName} {year}
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-100 p-5">
              <h2 className="text-lg font-semibold text-gray-800">
                {editingId ? "Edit Allocation" : "Add Allocation"}
              </h2>

              <button
                onClick={() => {
                  setModalOpen(false);
                  setModalError("");
                }}
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={saveAllocation} className="space-y-4 p-5">
              {modalError && (
                <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  <AlertTriangle size={20} className="mt-0.5 shrink-0" />

                  <div>
                    <p className="font-semibold">Unable to save allocation</p>
                    <p className="mt-1">{modalError}</p>
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Brand
                </label>

                <select
                  required
                  value={form.brand_id}
                  onChange={(e) => {
                    setModalError("");
                    setForm({
                      ...form,
                      brand_id: e.target.value,
                      process_id: "",
                      employee_id: "",
                    });
                  }}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm"
                >
                  <option value="">Select brand</option>
                  {brands.map((brand) => (
                    <option key={brand.id} value={brand.id}>
                      {brand.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Process
                </label>

                <select
                  required
                  disabled={!form.brand_id}
                  value={form.process_id}
                  onChange={(e) => {
                    setModalError("");
                    setForm({
                      ...form,
                      process_id: e.target.value,
                      employee_id: "",
                    });
                  }}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm disabled:bg-gray-100"
                >
                  <option value="">Select process</option>
                  {availableProcesses.map((process) => (
                    <option key={process.id} value={process.id}>
                      {process.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Employee
                </label>

                <select
                  required
                  disabled={!form.brand_id || !form.process_id}
                  value={form.employee_id}
                  onChange={(e) => updateForm("employee_id", e.target.value)}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm disabled:bg-gray-100"
                >
                  <option value="">Select assigned employee</option>
                  {availableEmployees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </select>

                {form.brand_id &&
                  form.process_id &&
                  availableEmployees.length === 0 && (
                    <p className="mt-1 text-xs text-orange-600">
                      No active employees are assigned to this brand and process.
                    </p>
                  )}
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Date
                </label>

                <input
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => updateForm("date", e.target.value)}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Shift Start
                  </label>

                  <input
                    type="time"
                    value={form.shift_start}
                    onChange={(e) => updateForm("shift_start", e.target.value)}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Shift End
                  </label>

                  <input
                    type="time"
                    value={form.shift_end}
                    onChange={(e) => updateForm("shift_end", e.target.value)}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setModalOpen(false);
                    setModalError("");
                  }}
                  className="rounded-lg border border-gray-200 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={!form.employee_id || !form.brand_id || !form.process_id}
                  className="rounded-lg bg-[#7565E8] px-5 py-2 text-sm font-semibold text-white hover:bg-[#6554D6] disabled:opacity-50"
                >
                  {editingId ? "Update Allocation" : "Create Allocation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
