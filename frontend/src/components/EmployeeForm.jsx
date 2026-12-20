
import { useEffect, useState } from "react";
import { X, UserPlus, Loader2 } from "lucide-react";
import api from "../services/api";

const initialForm = {
  name: "",
  email: "",
  role: "Agent",
  pod_id: "",
  weekly_off_day: "6",
  holiday_available: false,
  active: true,
};

const weekDays = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export default function EmployeeForm({
  onClose,
  onCreated,
  employee = null,
}) {
  const [form, setForm] = useState(initialForm);
  const [pods, setPods] = useState([]);
  const [loadingPods, setLoadingPods] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadPods() {
      try {
        const response = await api.get("/pods/");
        setPods(response.data);
      } catch (err) {
        setError(
          err.response?.data?.detail || "Unable to load pods."
        );
      } finally {
        setLoadingPods(false);
      }
    }

    loadPods();

    if (employee) {
      setForm({
        name: employee.name || "",
        email: employee.email || "",
        role: employee.role || "Agent",
        pod_id: employee.pod_id
          ? String(employee.pod_id)
          : "",
        weekly_off_day: String(
          employee.weekly_off_day ?? 6
        ),
        holiday_available:
          employee.holiday_available ?? false,
        active: employee.active ?? true,
      });
    } else {
      setForm(initialForm);
    }
  }, [employee]);

  function handleChange(event) {
    const { name, value, type, checked } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    try {
      setSubmitting(true);

      const payload = {
        ...form,
        pod_id: form.pod_id
          ? Number(form.pod_id)
          : null,
        weekly_off_day: Number(form.weekly_off_day),
      };

      if (employee) {
        await api.put(
          `/employees/${employee.id}`,
          payload
        );
      } else {
        await api.post("/employees/", payload);
      }

      await onCreated();
      onClose();
    } catch (err) {
      const detail = err.response?.data?.detail;

      setError(
        Array.isArray(detail)
          ? detail.map((item) => item.msg).join(", ")
          : detail || "Unable to save employee."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    "mt-2 w-full rounded-lg border border-gray-200 bg-white px-3 py-3 text-sm text-gray-700 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      
<div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-primary-light p-3 text-primary">
              <UserPlus size={21} />
            </div>

            <div>
              <h2 className="text-lg font-bold text-gray-800">
                {employee
                  ? "Edit Employee"
                  : "Add New Employee"}
              </h2>

              <p className="mt-1 text-xs text-gray-400">
                Enter employee details and work preferences.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <X size={20} />
          </button>
        </div>

        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-5 p-6"
        >
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

            <div>
              <label className="text-sm font-medium text-gray-700">
                Employee Name *
              </label>

              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Enter full name"
                className={inputClass}
                required
              />
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700">
                Email Address *
              </label>

              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="employee@example.com"
                className={inputClass}
                required
              />
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700">
                Employee Role
              </label>

              <input
                name="role"
                value={form.role}
                onChange={handleChange}
                placeholder="Agent"
                className={inputClass}
                required
              />
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700">
                Assign Pod
              </label>

              <select
                name="pod_id"
                value={form.pod_id}
                onChange={handleChange}
                className={inputClass}
                disabled={loadingPods}
              >
                <option value="">
                  {loadingPods
                    ? "Loading pods..."
                    : "No pod assigned"}
                </option>

                {pods.map((pod) => (
                  <option key={pod.id} value={pod.id}>
                    {pod.name || `Pod ${pod.id}`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700">
                Weekly Off Day
              </label>

              <select
                name="weekly_off_day"
                value={form.weekly_off_day}
                onChange={handleChange}
                className={inputClass}
              >
                {weekDays.map((day, index) => (
                  <option key={day} value={index}>
                    {day}
                  </option>
                ))}
              </select>

              <p className="mt-1 text-xs text-gray-400">
                Select the employee's regular weekly off.
              </p>
            </div>
          </div>

          {/* Availability settings */}
          <div className="space-y-4 rounded-xl bg-gray-50 p-4">

            <label className="flex cursor-pointer items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-700">
                  Holiday Availability
                </p>

                <p className="mt-1 text-xs text-gray-400">
                  Can this employee work on public holidays?
                </p>
              </div>

              <input
                type="checkbox"
                name="holiday_available"
                checked={form.holiday_available}
                onChange={handleChange}
                className="h-4 w-4 accent-primary"
              />
            </label>

            <div className="border-t border-gray-200" />

            <label className="flex cursor-pointer items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-700">
                  Active Employee
                </p>

                <p className="mt-1 text-xs text-gray-400">
                  Is this employee currently active?
                </p>
              </div>

              <input
                type="checkbox"
                name="active"
                checked={form.active}
                onChange={handleChange}
                className="h-4 w-4 accent-primary"
              />
            </label>
          </div>

          {/* Footer buttons */}
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-5">

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-gray-200 px-5 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting || loadingPods}
              className="flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold hover:!bg-[#5143BB] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && (
                <Loader2 size={16} className="animate-spin" />
              )}

              {submitting
                ? "Saving..."
                : employee
                  ? "Update Employee"
                  : "Create Employee"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
