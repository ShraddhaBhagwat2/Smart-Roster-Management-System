
import { useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  Plus,
  Pencil,
  X,
  Loader2,
  Layers,
  Power,
} from "lucide-react";

import api from "../services/api";

const initialForm = {
  name: "",
  brand_id: "",
  active: true,
};

export default function Processes() {
  const [processes, setProcesses] = useState([]);
  const [brands, setBrands] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [selectedProcess, setSelectedProcess] = useState(null);
  const [form, setForm] = useState(initialForm);

  async function loadData() {
    try {
      setLoading(true);
      setError("");

      const [processResponse, brandResponse] = await Promise.all([
        api.get("/processes/"),
        api.get("/brands/"),
      ]);

      setProcesses(processResponse.data);
      setBrands(brandResponse.data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to load processes. Please check the backend."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function getBrandName(brandId) {
    const brand = brands.find((item) => item.id === brandId);
    return brand ? brand.name : "Unknown Brand";
  }

  const filteredProcesses = useMemo(() => {
    const searchText = search.toLowerCase();

    return processes.filter(
      (process) =>
        process.name.toLowerCase().includes(searchText) ||
        getBrandName(process.brand_id).toLowerCase().includes(searchText) ||
        String(process.id).includes(searchText)
    );
  }, [processes, brands, search]);

  function openAddForm() {
    setSelectedProcess(null);

    setForm({
      ...initialForm,
      brand_id: brands.length > 0 ? String(brands[0].id) : "",
    });

    setError("");
    setShowForm(true);
  }

  function openEditForm(process) {
    setSelectedProcess(process);

    setForm({
      name: process.name,
      brand_id: String(process.brand_id),
      active: process.active,
    });

    setError("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setSelectedProcess(null);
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
        brand_id: Number(form.brand_id),
        active: form.active,
      };

      if (selectedProcess) {
        await api.put(`/processes/${selectedProcess.id}`, payload);
      } else {
        await api.post("/processes/", payload);
      }

      closeForm();
      await loadData();
    } catch (err) {
      const detail = err.response?.data?.detail;

      setError(
        Array.isArray(detail)
          ? detail.map((item) => item.msg).join(", ")
          : detail || "Unable to save process."
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(process) {
    const action = process.active ? "deactivate" : "activate";

    if (
      !window.confirm(
        `Are you sure you want to ${action} "${process.name}"?`
      )
    ) {
      return;
    }

    try {
      setUpdatingId(process.id);
      setError("");

      await api.put(`/processes/${process.id}`, {
        name: process.name,
        brand_id: process.brand_id,
        active: !process.active,
      });

      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          `Unable to ${action} process.`
      );
    } finally {
      setUpdatingId(null);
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
            Process Management
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Manage processes and link them to the appropriate brands.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddForm}
          disabled={brands.length === 0}
          style={{ backgroundColor: "#6758D8", color: "#FFFFFF" }}
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold shadow-md hover:!bg-[#5143BB] disabled:opacity-50"
        >
          <Plus size={18} />
          Add Process
        </button>
      </div>

      {/* Summary cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">Total Processes</p>
            <Layers size={20} className="text-[#6758D8]" />
          </div>
          <h2 className="mt-3 text-2xl font-bold text-gray-800">
            {loading ? "..." : processes.length}
          </h2>
        </div>

        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">Active Processes</p>
            <Power size={20} className="text-green-500" />
          </div>
          <h2 className="mt-3 text-2xl font-bold text-gray-800">
            {loading
              ? "..."
              : processes.filter((process) => process.active).length}
          </h2>
        </div>

        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">Brands</p>
            <Layers size={20} className="text-blue-500" />
          </div>
          <h2 className="mt-3 text-2xl font-bold text-gray-800">
            {loading ? "..." : brands.length}
          </h2>
        </div>
      </div>

      {/* Process table */}
      <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 border-b border-gray-100 p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-gray-800">
              All Processes
            </h2>
            <p className="mt-1 text-xs text-gray-400">
              Process details and associated brands
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2">
              <Search size={16} className="text-gray-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search processes..."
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

        {loading ? (
          <div className="p-12 text-center text-sm text-gray-500">
            Loading processes...
          </div>
        ) : filteredProcesses.length === 0 ? (
          <div className="p-12 text-center">
            <Layers className="mx-auto mb-3 text-gray-300" size={35} />
            <p className="font-medium text-gray-600">
              No processes found
            </p>
            <p className="mt-1 text-sm text-gray-400">
              Add a process or try a different search.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] text-left">
              <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-5 py-4">Process</th>
                  <th className="px-5 py-4">Process ID</th>
                  <th className="px-5 py-4">Brand</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {filteredProcesses.map((process) => (
                  <tr key={process.id} className="transition hover:bg-gray-50">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="grid h-10 w-10 place-items-center rounded-xl bg-purple-50 text-[#6758D8]">
                          <Layers size={19} />
                        </div>
                        <p className="text-sm font-semibold text-gray-800">
                          {process.name}
                        </p>
                      </div>
                    </td>

                    <td className="px-5 py-4 text-sm text-gray-600">
                      PROC-{String(process.id).padStart(3, "0")}
                    </td>

                    <td className="px-5 py-4 text-sm font-medium text-gray-700">
                      {getBrandName(process.brand_id)}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          process.active
                            ? "bg-green-50 text-green-700"
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {process.active ? "Active" : "Inactive"}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditForm(process)}
                          className="flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-[#6758D8] hover:bg-purple-50"
                        >
                          <Pencil size={14} />
                          Edit
                        </button>

                        <button
                          type="button"
                          disabled={updatingId === process.id}
                          onClick={() => toggleActive(process)}
                          className={`rounded-lg border px-3 py-2 text-sm font-medium disabled:opacity-50 ${
                            process.active
                              ? "border-orange-200 text-orange-600 hover:bg-orange-50"
                              : "border-green-200 text-green-600 hover:bg-green-50"
                          }`}
                        >
                          {updatingId === process.id
                            ? "Updating..."
                            : process.active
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
        )}

        {!loading && (
          <div className="border-t border-gray-100 px-5 py-4 text-xs text-gray-400">
            Showing {filteredProcesses.length} of {processes.length} processes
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
                  {selectedProcess ? "Edit Process" : "Add New Process"}
                </h2>
                <p className="mt-1 text-xs text-gray-400">
                  Enter the process name and select its brand.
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
                  Process Name *
                </label>
                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="e.g. Customer Queries"
                  className={inputClass}
                  maxLength={100}
                  required
                />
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
                  <option value="">Select a brand</option>
                  {brands.map((brand) => (
                    <option key={brand.id} value={brand.id}>
                      {brand.name}
                      {brand.active ? "" : " (Inactive)"}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center gap-3 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      active: event.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-[#6758D8]"
                />
                Process is active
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
                    : selectedProcess
                      ? "Update Process"
                      : "Create Process"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
