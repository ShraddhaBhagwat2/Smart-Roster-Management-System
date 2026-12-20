
import { useEffect, useState } from "react";
import {
  Users,
  Building2,
  BriefcaseBusiness,
  GitBranch,
  CalendarDays,
  ClipboardList,
  RefreshCw,
} from "lucide-react";

import api from "../services/api";

const cards = [
  {
    label: "Total Employees",
    key: "employees",
    icon: Users,
    color: "bg-purple-50 text-purple-600",
  },
  {
    label: "Total Pods",
    key: "pods",
    icon: Building2,
    color: "bg-blue-50 text-blue-600",
  },
  {
    label: "Total Brands",
    key: "brands",
    icon: BriefcaseBusiness,
    color: "bg-green-50 text-green-600",
  },
  {
    label: "Total Processes",
    key: "processes",
    icon: GitBranch,
    color: "bg-orange-50 text-orange-600",
  },
];

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadDashboard() {
    try {
      setLoading(true);
      setError("");

      // Endpoint will be connected after verifying main.py.
      const response = await api.get("/dashboard/summary");
      setSummary(response.data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to load dashboard data. Check the backend connection."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  return (
    <div>
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">
            Dashboard Overview
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Monitor your workforce and roster management.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-600">
          <CalendarDays size={17} className="text-primary" />
          Smart Roster Management
        </div>
      </div>

      {error && (
        <div className="mb-5 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <span>{error}</span>
          <button onClick={loadDashboard} className="font-semibold underline">
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;

          return (
            <div
              key={card.key}
              className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-500">{card.label}</p>
                <div className={`rounded-xl p-3 ${card.color}`}>
                  <Icon size={21} />
                </div>
              </div>

              <h2 className="mt-5 text-3xl font-bold text-gray-800">
                {loading ? "..." : summary?.[card.key] ?? 0}
              </h2>

              <p className="mt-2 text-xs text-gray-400">
                Current system records
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-gray-800">Roster Management</h2>
              <p className="mt-1 text-xs text-gray-400">
                Monthly workforce scheduling overview
              </p>
            </div>
            <CalendarDays className="text-primary" size={22} />
          </div>

          <div className="flex min-h-[260px] flex-col items-center justify-center text-center">
            <div className="rounded-2xl bg-primary-light p-5 text-primary">
              <CalendarDays size={32} />
            </div>
            <h3 className="mt-4 font-semibold text-gray-700">
              Your roster workspace
            </h3>
            <p className="mt-2 max-w-sm text-sm leading-6 text-gray-400">
              Generate monthly rosters and monitor employee availability,
              staffing requirements and coverage gaps.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
          <h2 className="font-semibold text-gray-800">System Summary</h2>
          <p className="mt-1 text-xs text-gray-400">
            Additional management metrics
          </p>

          <div className="mt-6 space-y-5">
            {[
              ["Assignments", "assignments", ClipboardList],
              ["Working Rules", "working_rules", RefreshCw],
              ["Roster Allocations", "roster_allocations", CalendarDays],
            ].map(([label, key, Icon]) => (
              <div key={key} className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-gray-100 p-2 text-gray-600">
                    <Icon size={17} />
                  </div>
                  <span className="text-sm text-gray-600">{label}</span>
                </div>
                <strong className="text-sm text-gray-800">
                  {loading ? "..." : summary?.[key] ?? 0}
                </strong>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5 flex justify-end">
        <button
          onClick={loadDashboard}
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-dark"
        >
          <RefreshCw size={16} />
          Refresh Dashboard
        </button>
      </div>
    </div>
  );
}
