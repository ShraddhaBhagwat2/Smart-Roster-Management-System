
import { useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  Plus,
  Pencil,
  Trash2,
  X,
  Loader2,
  Users,
  Layers,
  BriefcaseBusiness,
} from "lucide-react";

import api from "../services/api";

const initialForm = {
  employee_id: "",
  brand_id: "",
  process_id: "",
  is_backup: false,
};

export default function Assignments() {
  const [assignments, setAssignments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [brands, setBrands] = useState([]);
  const [processes, setProcesses] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [employeeFilter, setEmployeeFilter] = useState("");
  const [brandFilter, setBrandFilter] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [form, setForm] = useState(initialForm);

  async function loadData() {
    try {
      setLoading(true);
      setError("");

      const [
        assignmentsResponse,
        employeesResponse,
        brandsResponse,
        processesResponse,
      ] = await Promise.all([
        api.get("/assignments/"),
        api.get("/employees/"),
        api.get("/brands/"),
        api.get("/processes/"),
      ]);

      setAssignments(assignmentsResponse.data);
      setEmployees(employeesResponse.data);
      setBrands(brandsResponse.data);
      setProcesses(processesResponse.data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to load assignments. Please check the backend."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function getEmployeeName(id) {
    return employees.find((employee) => employee.id === id)?.name ||
      `Employee ${id}`;
  }

  function getBrandName(id) {
    return brands.find((brand) => brand.id === id)?.name ||
      `Brand ${id}`;
  }

  function getProcessName(id) {
    return processes.find((process) => process.id === id)?.name ||
      `Process ${id}`;
  }

  const filteredAssignments = useMemo(() => {
    const searchText = search.toLowerCase();

    return assignments.filter((assignment) => {
      const matchesSearch =
        getEmployeeName(assignment.employee_id).toLowerCase().includes(searchText) ||
        getBrandName(assignment.brand_id).toLowerCase().includes(searchText) ||
        getProcessName(assignment.process_id).toLowerCase().includes(searchText) ||
        String(assignment.id).includes(searchText);

      const matchesEmployee =
        !employeeFilter ||
        assignment.employee_id === Number(employeeFilter);

      const matchesBrand =
        !brandFilter ||
        assignment.brand_id === Number(brandFilter);

      return matchesSearch && matchesEmployee && matchesBrand;
    });
  }, [assignments, employees, brands, processes, search, employeeFilter, brandFilter]);

  function openAddForm() {
    setSelectedAssignment(null);
    setForm(initialForm);
    setError("");
    setShowForm(true);
  }

  function openEditForm(assignment) {
    setSelectedAssignment(assignment);

    setForm({
      employee_id: String(assignment.employee_id),
      brand_id: String(assignment.brand_id),
      process_id: String(assignment.process_id),
      is_backup: assignment.is_backup,
    });

    setError("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setSelectedAssignment(null);
    setForm(initialForm);
    setError("");
  }

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
      ...(name === "brand_id" ? { process_id: "" } : {}),
    }));
  }

  const availableProcesses = processes.filter(
    (process) => process.brand_id === Number(form.brand_id)
  );

  async function handleSubmit(event) {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");

      const payload = {
        employee_id: Number(form.employee_id),
        brand_id: Number(form.brand_id),
        process_id: Number(form.process_id),
        is_backup: form.is_backup,
      };

      if (selectedAssignment) {
        await api.put(`/assignments/${selectedAssignment.id}`, payload);
      } else {
        await api.post("/assignments/", payload);
      }

      closeForm();
      await loadData();
    } catch (err) {
      const detail = err.response?.data?.detail;

      setError(
        Array.isArray(detail)
          ? detail.map((item) => item.msg).join(", ")
          : detail || "Unable to save assignment."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(assignment) {
    const confirmed = window.confirm(
      `Delete the assignment for ${getEmployeeName(assignment.employee_id)} to ${getProcessName(assignment.process_id)}?`
    );

    if (!confirmed) return;

    try {
      setDeletingId(assignment.id);
      setError("");

      await api.delete(`/assignments/${assignment.id}`);

      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to delete assignment."
      );
    } finally {
      setDeletingId(null);
    }
  }

  const inputClass =
    "mt-2 w-full rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-700 outline-none transition focus:border-[#6758D8] focus:ring-2 focus:ring-purple-100";

  return (
    <div className="w-full">
      {/* Heading */}
      <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">
            Assignment Management
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Assign employees to brands and processes, including backup responsibilities.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddForm}
          style={{ backgroundColor: "#6758D8", color: "#FFFFFF" }}
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold shadow-md hover:!bg-[#5143BB]"
        >
          <Plus size={18} />
          Add Assignment
        </button>
      </div>

      {/* Stats */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">Total Assignments</p>
            <BriefcaseBusiness size={20} className="text-[#6758D8]" />
          </div>
          <h2 className="mt-3 text-2xl font-bold text-gray-800">
            {loading ? "..." : assignments.length}
          </h2>
        </div>

        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">Assigned Employees</p>
            <Users size={20} className="text-blue-500" />
          </div>
          <h2 className="mt-3 text-2xl font-bold text-gray-800">
            {loading
              ? "..."
              : new Set(assignments.map((item) => item.employee_id)).size}
          </h2>
        </div>

        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">Backup Assignments</p>
            <Layers size={20} className="text-orange-500" />
          </div>
          <h2 className="mt-3 text-2xl font-bold text-gray-800">
            {loading
              ? "..."
              : assignments.filter((item) => item.is_backup).length}
          </h2>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 border-b border-gray-100 p-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-semibold text-gray-800">
                All Assignments
              </h2>
              <p className="mt-1 text-xs text-gray-400">
                Employee, brand and process mapping
              </p>
            </div>

            <button
              type="button"
              onClick={loadData}
              className="flex items-center justify-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50"
            >
              <RefreshCw size={15} />
              Refresh
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2">
              <Search size={16} className="text-gray-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search assignments..."
                className="w-full text-sm outline-none"
              />
            </div>

            <select
              value={employeeFilter}
              onChange={(event) => setEmployeeFilter(event.target.value)}
              className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 outline-none"
            >
              <option value="">All Employees</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.name}
                </option>
              ))}
            </select>

            <select
              value={brandFilter}
              onChange={(event) => setBrandFilter(event.target.value)}
              className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 outline-none"
            >
              <option value="">All Brands</option>
              {brands.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && !showForm && (
          <div className="m-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="p-12 text-center text-sm text-gray-500">
            Loading assignments...
          </div>
        ) : filteredAssignments.length === 0 ? (
          <div className="p-12 text-center">
            <BriefcaseBusiness className="mx-auto mb-3 text-gray-300" size={35} />
            <p className="font-medium text-gray-600">
              No assignments found
            </p>
            <p className="mt-1 text-sm text-gray-400">
              Try another search or add an assignment.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left">
              <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-5 py-4">Employee</th>
                  <th className="px-5 py-4">Brand</th>
                  <th className="px-5 py-4">Process</th>
                  <th className="px-5 py-4">Type</th>
                  <th className="px-5 py-4">Assignment ID</th>
                  <th className="px-5 py-4">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {filteredAssignments.map((assignment) => (
                  <tr key={assignment.id} className="transition hover:bg-gray-50">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="grid h-10 w-10 place-items-center rounded-full bg-purple-50 text-sm font-semibold text-[#6758D8]">
                          {getEmployeeName(assignment.employee_id)
                            .split(" ")
                            .map((part) => part[0])
                            .join("")
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-gray-800">
                            {getEmployeeName(assignment.employee_id)}
                          </p>
                          <p className="mt-1 text-xs text-gray-400">
                            Employee #{assignment.employee_id}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4 text-sm font-medium text-gray-700">
                      {getBrandName(assignment.brand_id)}
                    </td>

                    <td className="px-5 py-4 text-sm text-gray-600">
                      {getProcessName(assignment.process_id)}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          assignment.is_backup
                            ? "bg-orange-50 text-orange-700"
                            : "bg-green-50 text-green-700"
                        }`}
                      >
                        {assignment.is_backup ? "Backup" : "Primary"}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-sm text-gray-500">
                      ASG-{String(assignment.id).padStart(3, "0")}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditForm(assignment)}
                          className="flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-[#6758D8] hover:bg-purple-50"
                        >
                          <Pencil size={14} />
                          Edit
                        </button>

                        <button
                          type="button"
                          disabled={deletingId === assignment.id}
                          onClick={() => handleDelete(assignment)}
                          className="flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          {deletingId === assignment.id ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Trash2 size={14} />
                          )}
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && (
          <div className="border-t border-gray-100 px-5 py-4 text-xs text-gray-400">
            Showing {filteredAssignments.length} of {assignments.length} assignments
          </div>
        )}
      </div>

      {/* Add/Edit modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-5">
              <div>
                <h2 className="text-lg font-bold text-gray-800">
                  {selectedAssignment ? "Edit Assignment" : "Add Assignment"}
                </h2>
                <p className="mt-1 text-xs text-gray-400">
                  Link an employee to a brand and process.
                </p>
              </div>

              <button
                type="button"
                onClick={closeForm}
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 p-6">
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div>
                <label className="text-sm font-medium text-gray-700">
                  Employee *
                </label>
                <select
                  name="employee_id"
                  value={form.employee_id}
                  onChange={handleChange}
                  className={inputClass}
                  required
                >
                  <option value="">Select employee</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.name} {employee.active ? "" : "(Inactive)"}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700">
                  Brand *
                </label>
                <select
                  name="brand_id"
                  value={form.brand_id}
                  onChange={handleChange}
                  className={inputClass}
                  required
                >
                  <option value="">Select brand</option>
                  {brands.map((brand) => (
                    <option key={brand.id} value={brand.id}>
                      {brand.name} {brand.active ? "" : "(Inactive)"}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700">
                  Process *
                </label>
                <select
                  name="process_id"
                  value={form.process_id}
                  onChange={handleChange}
                  className={inputClass}
                  required
                  disabled={!form.brand_id}
                >
                  <option value="">Select process</option>
                  {availableProcesses.map((process) => (
                    <option key={process.id} value={process.id}>
                      {process.name} {process.active ? "" : "(Inactive)"}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center gap-3 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={form.is_backup}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      is_backup: event.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-[#6758D8]"
                />
                This is a backup assignment
              </label>

              <div className="flex justify-end gap-3 border-t border-gray-100 pt-5">
                <button
                  type="button"
                  onClick={closeForm}
                  className="rounded-lg border border-gray-200 px-5 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  style={{ backgroundColor: "#6758D8", color: "#FFFFFF" }}
                  className="flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold hover:!bg-[#5143BB] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && <Loader2 size={16} className="animate-spin" />}
                  {saving
                    ? "Saving..."
                    : selectedAssignment
                      ? "Update Assignment"
                      : "Create Assignment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
