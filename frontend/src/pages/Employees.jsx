
import { useEffect, useMemo, useState } from "react";
import {
  Users,
  Search,
  RefreshCw,
  UserPlus,
  Mail,
  ChevronDown,
  Pencil,
  Power,
} from "lucide-react";

import api from "../services/api";
import EmployeeForm from "../components/EmployeeForm";

const weekDays = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export default function Employees() {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [showForm, setShowForm] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  async function loadEmployees() {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/employees/");
      setEmployees(response.data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to load employees. Please check the backend."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEmployees();
  }, []);

  const filteredEmployees = useMemo(() => {
    return employees.filter((employee) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        employee.name?.toLowerCase().includes(searchText) ||
        employee.email?.toLowerCase().includes(searchText) ||
        String(employee.id).includes(searchText);

      const matchesStatus =
        statusFilter === "All" ||
        (statusFilter === "Active" && employee.active) ||
        (statusFilter === "Inactive" && !employee.active);

      return matchesSearch && matchesStatus;
    });
  }, [employees, search, statusFilter]);

  const activeCount = employees.filter(
    (employee) => employee.active
  ).length;

  const inactiveCount = employees.length - activeCount;

  function closeForm() {
    setShowForm(false);
    setSelectedEmployee(null);
  }

  async function toggleEmployeeStatus(employee) {
    const action = employee.active ? "deactivate" : "activate";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${employee.name}?`
    );

    if (!confirmed) return;

    try {
      setUpdatingId(employee.id);
      setError("");

      await api.put(`/employees/${employee.id}`, {
        name: employee.name,
        email: employee.email,
        role: employee.role,
        pod_id: employee.pod_id,
        weekly_off_day: employee.weekly_off_day,
        weekly_off_days: employee.weekly_off_days,
        holiday_available: employee.holiday_available,
        active: !employee.active,
      });

      await loadEmployees();
    } catch (err) {
      const detail = err.response?.data?.detail;

      setError(
        Array.isArray(detail)
          ? detail.map((item) => item.msg).join(", ")
          : detail || `Unable to ${action} employee.`
      );
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="w-full">

      {/* Page heading */}
      <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">
            Employee Management
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            View and manage your organization's employees.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSelectedEmployee(null);
            setShowForm(true);
          }}
          style={{
            backgroundColor: "#6758D8",
            color: "#FFFFFF",
          }}
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold shadow-md hover:!bg-[#5143BB]"
        >
          <UserPlus size={18} />
          Add Employee
        </button>
      </div>

      {/* Statistics */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Total Employees</p>
          <h2 className="mt-3 text-2xl font-bold text-gray-800">
            {loading ? "..." : employees.length}
          </h2>
        </div>

        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Active Employees</p>
          <h2 className="mt-3 text-2xl font-bold text-green-600">
            {loading ? "..." : activeCount}
          </h2>
        </div>

        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Inactive Employees</p>
          <h2 className="mt-3 text-2xl font-bold text-red-500">
            {loading ? "..." : inactiveCount}
          </h2>
        </div>
      </div>

      {/* Employee table */}
      <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">

        {/* Toolbar */}
        <div className="flex flex-col justify-between gap-4 border-b border-gray-100 p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-gray-800">
              All Employees
            </h2>
            <p className="mt-1 text-xs text-gray-400">
              Employee records retrieved from the database
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2">
              <Search size={16} className="text-gray-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search employees..."
                className="w-full text-sm outline-none sm:w-44"
              />
            </div>

            <div className="relative">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full appearance-none rounded-lg border border-gray-200 bg-white px-3 py-2 pr-9 text-sm outline-none focus:border-[#6758D8] sm:w-36"
              >
                <option value="All">All Status</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>

              <ChevronDown
                size={15}
                className="pointer-events-none absolute right-3 top-3 text-gray-400"
              />
            </div>

            <button
              type="button"
              onClick={loadEmployees}
              className="flex items-center justify-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50"
            >
              <RefreshCw size={15} />
              Refresh
            </button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="m-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Loading */}
        {loading ? (
          <div className="p-12 text-center text-sm text-gray-500">
            Loading employees...
          </div>
        ) : !error && filteredEmployees.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="mx-auto mb-3 text-gray-300" size={35} />
            <p className="font-medium text-gray-600">
              No employees found
            </p>
          </div>
        ) : (
          !error && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-left">
                <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-5 py-4">Employee</th>
                    <th className="px-5 py-4">Employee ID</th>
                    <th className="px-5 py-4">Role</th>
                    <th className="px-5 py-4">Pod</th>
                    <th className="px-5 py-4">Weekly Off</th>
                    <th className="px-5 py-4">Holiday Available</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {filteredEmployees.map((employee) => (
                    <tr key={employee.id} className="transition hover:bg-gray-50">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="grid h-9 w-9 place-items-center rounded-full bg-purple-50 text-xs font-bold text-[#6758D8]">
                            {employee.name?.charAt(0)?.toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-gray-800">
                              {employee.name}
                            </p>
                            <p className="mt-1 flex items-center gap-1 text-xs text-gray-400">
                              <Mail size={12} />
                              {employee.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-sm text-gray-600">
                        EMP-{String(employee.id).padStart(3, "0")}
                      </td>

                      <td className="px-5 py-4 text-sm text-gray-600">
                        {employee.role}
                      </td>

                      <td className="px-5 py-4 text-sm text-gray-600">
                        Pod {employee.pod_id ?? "Not assigned"}
                      </td>

                      <td className="px-5 py-4 text-sm text-gray-600">
                        {weekDays[employee.weekly_off_day] ?? "Not set"}
                      </td>

                      <td className="px-5 py-4 text-sm">
                        {employee.holiday_available ? "Yes" : "No"}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            employee.active
                              ? "bg-green-50 text-green-700"
                              : "bg-red-50 text-red-600"
                          }`}
                        >
                          {employee.active ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedEmployee(employee);
                              setShowForm(false);
                            }}
                            className="flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-[#6758D8] hover:bg-purple-50"
                          >
                            <Pencil size={14} />
                            Edit
                          </button>

                          <button
                            type="button"
                            disabled={updatingId === employee.id}
                            onClick={() => toggleEmployeeStatus(employee)}
                            className={`flex items-center gap-1 rounded-lg border px-3 py-2 text-sm font-medium disabled:opacity-50 ${
                              employee.active
                                ? "border-red-200 text-red-600 hover:bg-red-50"
                                : "border-green-200 text-green-600 hover:bg-green-50"
                            }`}
                          >
                            <Power size={14} />
                            {updatingId === employee.id
                              ? "Saving..."
                              : employee.active
                                ? "Deactivate"
                                : "Activate"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {/* Footer */}
        {!loading && !error && (
          <div className="border-t border-gray-100 px-5 py-4 text-xs text-gray-400">
            Showing {filteredEmployees.length} of {employees.length} employees
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {(showForm || selectedEmployee) && (
        <EmployeeForm
          employee={selectedEmployee}
          onClose={closeForm}
          onCreated={loadEmployees}
        />
      )}
    </div>
  );
}
