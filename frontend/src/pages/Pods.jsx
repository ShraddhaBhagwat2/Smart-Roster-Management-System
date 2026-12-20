
import { useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  Plus,
  Pencil,
  Trash2,
  Users,
  X,
  Loader2,
  Layers,
} from "lucide-react";

import api from "../services/api";

const initialForm = {
  name: "",
  lead_name: "",
};

export default function Pods() {
  const [pods, setPods] = useState([]);
  const [employees, setEmployees] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [selectedPod, setSelectedPod] = useState(null);
  const [form, setForm] = useState(initialForm);

  async function loadData() {
    try {
      setLoading(true);
      setError("");

      const [podsResponse, employeesResponse] = await Promise.all([
        api.get("/pods/"),
        api.get("/employees/"),
      ]);

      setPods(podsResponse.data);
      setEmployees(employeesResponse.data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to load pods. Please check the backend."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const filteredPods = useMemo(() => {
    const searchText = search.toLowerCase();

    return pods.filter(
      (pod) =>
        pod.name.toLowerCase().includes(searchText) ||
        pod.lead_name.toLowerCase().includes(searchText) ||
        String(pod.id).includes(searchText)
    );
  }, [pods, search]);

  function getEmployeeCount(podId) {
    return employees.filter(
      (employee) => employee.pod_id === podId
    ).length;
  }

  function openAddForm() {
    setSelectedPod(null);
    setForm(initialForm);
    setError("");
    setShowForm(true);
  }

  function openEditForm(pod) {
    setSelectedPod(pod);
    setForm({
      name: pod.name,
      lead_name: pod.lead_name,
    });
    setError("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setSelectedPod(null);
    setForm(initialForm);
    setError("");
  }

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");

      const payload = {
        name: form.name.trim(),
        lead_name: form.lead_name.trim(),
      };

      if (selectedPod) {
        await api.put(`/pods/${selectedPod.id}`, payload);
      } else {
        await api.post("/pods/", payload);
      }

      closeForm();
      await loadData();
    } catch (err) {
      const detail = err.response?.data?.detail;

      setError(
        Array.isArray(detail)
          ? detail.map((item) => item.msg).join(", ")
          : detail || "Unable to save pod."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(pod) {
    const employeeCount = getEmployeeCount(pod.id);

    if (employeeCount > 0) {
      window.alert(
        `Cannot delete ${pod.name} because ${employeeCount} employee(s) belong to this pod. Move them to another pod first.`
      );
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete "${pod.name}"?`
    );

    if (!confirmed) return;

    try {
      setDeletingId(pod.id);
      setError("");

      await api.delete(`/pods/${pod.id}`);

      await loadData();
    } catch (err) {
      const detail = err.response?.data?.detail;

      setError(
        Array.isArray(detail)
          ? detail.map((item) => item.msg).join(", ")
          : detail || "Unable to delete pod."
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
            Pod Management
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Organize employees into teams and manage pod leads.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddForm}
          style={{
            backgroundColor: "#6758D8",
            color: "#FFFFFF",
          }}
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold shadow-md hover:!bg-[#5143BB]"
        >
          <Plus size={18} />
          Add Pod
        </button>
      </div>

      {/* Summary cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">Total Pods</p>
            <Layers size={20} className="text-[#6758D8]" />
          </div>
          <h2 className="mt-3 text-2xl font-bold text-gray-800">
            {loading ? "..." : pods.length}
          </h2>
        </div>

        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">Employees Assigned</p>
            <Users size={20} className="text-blue-500" />
          </div>
          <h2 className="mt-3 text-2xl font-bold text-gray-800">
            {loading
              ? "..."
              : employees.filter((employee) => employee.pod_id !== null).length}
          </h2>
        </div>

        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">Unassigned Employees</p>
            <Users size={20} className="text-orange-500" />
          </div>
          <h2 className="mt-3 text-2xl font-bold text-gray-800">
            {loading
              ? "..."
              : employees.filter((employee) => employee.pod_id === null).length}
          </h2>
        </div>
      </div>

      {/* Pod table */}
      <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">

        {/* Toolbar */}
        <div className="flex flex-col justify-between gap-4 border-b border-gray-100 p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-gray-800">
              All Pods
            </h2>
            <p className="mt-1 text-xs text-gray-400">
              Pod details and team sizes
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2">
              <Search size={16} className="text-gray-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search pods..."
                className="w-full text-sm outline-none sm:w-44"
              />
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
        </div>

        {error && !showForm && (
          <div className="m-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Loading and empty states */}
        {loading ? (
          <div className="p-12 text-center text-sm text-gray-500">
            Loading pods...
          </div>
        ) : filteredPods.length === 0 ? (
          <div className="p-12 text-center">
            <Layers className="mx-auto mb-3 text-gray-300" size={35} />
            <p className="font-medium text-gray-600">
              No pods found
            </p>
            <p className="mt-1 text-sm text-gray-400">
              Add a pod or try a different search.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left">
              <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-5 py-4">Pod</th>
                  <th className="px-5 py-4">Pod ID</th>
                  <th className="px-5 py-4">Pod Lead</th>
                  <th className="px-5 py-4">Employees</th>
                  <th className="px-5 py-4">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {filteredPods.map((pod) => (
                  <tr key={pod.id} className="transition hover:bg-gray-50">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="grid h-10 w-10 place-items-center rounded-xl bg-purple-50 text-[#6758D8]">
                          <Layers size={19} />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-gray-800">
                            {pod.name}
                          </p>
                          <p className="mt-1 text-xs text-gray-400">
                            Team pod
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4 text-sm text-gray-600">
                      POD-{String(pod.id).padStart(3, "0")}
                    </td>

                    <td className="px-5 py-4 text-sm font-medium text-gray-700">
                      {pod.lead_name}
                    </td>

                    <td className="px-5 py-4">
                      <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                        <Users size={13} />
                        {getEmployeeCount(pod.id)} employees
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditForm(pod)}
                          className="flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-[#6758D8] hover:bg-purple-50"
                        >
                          <Pencil size={14} />
                          Edit
                        </button>

                        <button
                          type="button"
                          disabled={deletingId === pod.id}
                          onClick={() => handleDelete(pod)}
                          className="flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          {deletingId === pod.id ? (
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
            Showing {filteredPods.length} of {pods.length} pods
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
                  {selectedPod ? "Edit Pod" : "Add New Pod"}
                </h2>
                <p className="mt-1 text-xs text-gray-400">
                  Enter the pod name and pod lead.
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
                  Pod Name *
                </label>
                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="e.g. Customer Support Pod"
                  className={inputClass}
                  maxLength={100}
                  required
                />
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700">
                  Pod Lead Name *
                </label>
                <input
                  name="lead_name"
                  value={form.lead_name}
                  onChange={handleChange}
                  placeholder="Enter pod lead name"
                  className={inputClass}
                  maxLength={100}
                  required
                />
              </div>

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
                  style={{
                    backgroundColor: "#6758D8",
                    color: "#FFFFFF",
                  }}
                  className="flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold hover:!bg-[#5143BB] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && <Loader2 size={16} className="animate-spin" />}
                  {saving
                    ? "Saving..."
                    : selectedPod
                      ? "Update Pod"
                      : "Create Pod"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
