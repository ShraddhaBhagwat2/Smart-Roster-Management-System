
import { useEffect, useMemo, useState } from "react";
import {
  RefreshCw,
  Search,
  Users,
  CalendarDays,
  AlertTriangle,
  CheckCircle2,
  Building2,
  Filter,
} from "lucide-react";

import api from "../services/api";

export default function RosterAnalytics() {
  const [employees, setEmployees] = useState([]);
  const [pods, setPods] = useState([]);
  const [brands, setBrands] = useState([]);
  const [processes, setProcesses] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [rules, setRules] = useState([]);
  const [dailyRules, setDailyRules] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [allocations, setAllocations] = useState([]);

  const [scope, setScope] = useState("Company");
  const [podId, setPodId] = useState("all");
  const [brandId, setBrandId] = useState("all");
  const [processId, setProcessId] = useState("all");
  const [employeeId, setEmployeeId] = useState("all");

  const [month, setMonth] = useState(1);
  const [year, setYear] = useState(2027);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const results = await Promise.all([
        api.get("/employees/"),
        api.get("/pods/"),
        api.get("/brands/"),
        api.get("/processes/"),
        api.get("/assignments/"),
        api.get("/working-rules/"),
        api.get("/daily-staffing-rules/"),
        api.get("/holidays/"),
        api.get("/roster-allocations/"),
      ]);

      setEmployees(results[0].data);
      setPods(results[1].data);
      setBrands(results[2].data);
      setProcesses(results[3].data);
      setAssignments(results[4].data);
      setRules(results[5].data);
      setDailyRules(results[6].data);
      setHolidays(results[7].data);
      setAllocations(results[8].data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to load roster analytics."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (processId === "all") return;

    const selectedProcess = processes.find(
      (p) => String(p.id) === String(processId)
    );

    if (
      !selectedProcess ||
      (brandId !== "all" &&
        String(selectedProcess.brand_id) !== String(brandId))
    ) {
      setProcessId("all");
    }
  }, [brandId, processId, processes]);

  useEffect(() => {
    if (employeeId === "all") return;

    const selectedEmployee = employees.find(
      (e) => String(e.id) === String(employeeId)
    );

    if (
      !selectedEmployee ||
      !selectedEmployee.active ||
      (podId !== "all" &&
        String(selectedEmployee.pod_id) !== String(podId))
    ) {
      setEmployeeId("all");
    }
  }, [podId, employeeId, employees]);

  const filteredEmployees = useMemo(
    () =>
      employees.filter(
        (e) =>
          e.active &&
          (podId === "all" || String(e.pod_id) === podId)
      ),
    [employees, podId]
  );

  const filteredProcesses = useMemo(
  () =>
    processes.filter((p) => {
      if (p.active === false) return false;

      const brand = brands.find(
        (b) => String(b.id) === String(p.brand_id)
      );

      if (!brand || brand.active === false) return false;

      const matchesBrand =
        brandId === "all" || String(p.brand_id) === brandId;

      const matchesProcess =
        processId === "all" || String(p.id) === processId;

      return matchesBrand && matchesProcess;
    }),
  [processes, brands, brandId, processId]
);

  const monthDays = new Date(year, month, 0).getDate();

  function getRule(id) {
    return rules.find(
      (r) => String(r.process_id) === String(id)
    );
  }

  function isHoliday(dateString) {
    return holidays.some(
      (h) =>
        String(h.date).slice(0, 10) === dateString ||
        String(h.holiday_date).slice(0, 10) === dateString
    );
  }

  function isOperating(process, dateString) {
  const rule = getRule(process.id);

  if (!rule) return false;

  const [y, m, d] = dateString.split("-").map(Number);
  const date = new Date(y, m - 1, d);

  // Match Python weekday:
  // Monday = 0 ... Sunday = 6
  const weekday = (date.getDay() + 6) % 7;

  const operatingDays = rule.operating_days || [];

  // Backend requires the weekday to be configured.
  if (!operatingDays.includes(weekday)) {
    return false;
  }

  const operatingMode = (
    rule.operating_mode || "EVERY_DAY"
  ).toUpperCase();

  const holiday = isHoliday(dateString);
  const sunday = weekday === 6;

  if (operatingMode === "EVERY_DAY") {
    return true;
  }

  if (operatingMode === "EXCEPT_HOLIDAYS") {
    return !holiday;
  }

  if (operatingMode === "SUNDAY_HOLIDAY_OFF") {
    return !sunday && !holiday;
  }

  return false;
}

  function getRequired(id, dateString) {
    const dailyRule = dailyRules.find(
      (r) =>
        String(r.process_id) === String(id) &&
        (
          String(r.date).slice(0, 10) === dateString ||
          String(r.allocation_date).slice(0, 10) === dateString
        )
    );

    if (dailyRule) {
      return Math.max(1, Number(dailyRule.minimum_staff) || 1);
    }

    return Math.max(
      1,
      Number(getRule(id)?.minimum_staff) || 1
    );
  }

  // Build active employee lookup.
  const activeEmployeeIds = useMemo(
    () =>
      new Set(
        employees
          .filter((e) => e.active)
          .map((e) => String(e.id))
      ),
    [employees]
  );

  // Build valid process assignments.
  // Both primary and backup assignments count as valid.
  const validAssignmentsByProcess = useMemo(() => {
    const map = new Map();

    assignments.forEach((assignment) => {
      const processKey = String(assignment.process_id);

      if (!map.has(processKey)) {
        map.set(processKey, new Set());
      }

      if (activeEmployeeIds.has(String(assignment.employee_id))) {
        map.get(processKey).add(String(assignment.employee_id));
      }
    });

    return map;
  }, [assignments, activeEmployeeIds]);

  // Calculate coverage consistently using saved allocations.
  const coverage = useMemo(() => {
    const rows = [];

    filteredProcesses.forEach((process) => {
      const assignedIds =
        validAssignmentsByProcess.get(String(process.id)) ||
        new Set();

      const eligibleEmployees = employees.filter(
        (employee) =>
          employee.active &&
          assignedIds.has(String(employee.id)) &&
          (
            scope !== "Pod" ||
            podId === "all" ||
            String(employee.pod_id) === podId
          )
      );

      const eligibleIds = new Set(
        eligibleEmployees.map((e) => String(e.id))
      );

      for (let day = 1; day <= monthDays; day++) {
        const dateString = `${year}-${String(month).padStart(
          2,
          "0"
        )}-${String(day).padStart(2, "0")}`;

        if (!isOperating(process, dateString)) continue;

        const required = getRequired(process.id, dateString);

        // Count distinct active, assigned employees only.
        const actualEmployeeIds = new Set();

        allocations.forEach((allocation) => {
          if (
            String(allocation.process_id) === String(process.id) &&
            String(allocation.brand_id) === String(process.brand_id) &&
            String(allocation.date).slice(0, 10) === dateString &&
            eligibleIds.has(String(allocation.employee_id))
          ) {
            actualEmployeeIds.add(String(allocation.employee_id));
          }
        });

        const actual = actualEmployeeIds.size;
        const shortage = Math.max(0, required - actual);

        rows.push({
          date: dateString,
          brand:
            brands.find(
              (b) => String(b.id) === String(process.brand_id)
            )?.name || "Unknown",
          process: process.name,
          processId: process.id,
          required,
          actual,
          shortage,
          status: shortage === 0 ? "Covered" : "Shortage",
        });
      }
    });

    return rows;
  }, [
    filteredProcesses,
    validAssignmentsByProcess,
    employees,
    allocations,
    brands,
    podId,
    month,
    year,
    monthDays,
    rules,
    dailyRules,
    holidays,
    scope,
  ]);

  const normalizedSearch = search.trim().toLowerCase();

  const filteredCoverage = coverage.filter((row) => {
    const searchableText = [
      row.date,
      row.brand,
      row.process,
      row.status,
      String(row.required),
      String(row.actual),
      String(row.shortage),
    ]
      .join(" ")
      .toLowerCase();

    return searchableText.includes(normalizedSearch);
  });

  const totalRequired = coverage.reduce(
    (sum, row) => sum + row.required,
    0
  );

  const totalActual = coverage.reduce(
    (sum, row) => sum + row.actual,
    0
  );

  // Total missing employee slots across all process-days.
  const totalMissingStaff = coverage.reduce(
    (sum, row) => sum + row.shortage,
    0
  );

  // Count each process-day with a shortage only once.
  const processDaysWithGaps = coverage.filter(
    (row) => row.shortage > 0
  ).length;

  const fullyCoveredProcessDays = coverage.filter(
    (row) => row.shortage === 0
  ).length;

  const coveragePercent =
    totalRequired > 0
      ? Math.min(
          100,
          Math.round((totalActual / totalRequired) * 100)
        )
      : 0;

  const visibleAllocations = allocations.filter((a) => {
    const dateMatches = String(a.date).startsWith(
      `${year}-${String(month).padStart(2, "0")}`
    );

    const employee = employees.find(
      (e) => String(e.id) === String(a.employee_id)
    );

    return (
      dateMatches &&
      employee?.active &&
      (podId === "all" ||
        String(employee?.pod_id) === podId) &&
      (brandId === "all" ||
        String(a.brand_id) === brandId) &&
      (processId === "all" ||
        String(a.process_id) === processId) &&
      (employeeId === "all" ||
        String(a.employee_id) === employeeId)
    );
  });

  const visibleEmployeeCount = new Set(
    visibleAllocations.map((a) => String(a.employee_id))
  ).size;

  function resetFilters() {
    setScope("Company");
    setPodId("all");
    setBrandId("all");
    setProcessId("all");
    setEmployeeId("all");
    setSearch("");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">
            Roster Analytics
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Unified company, pod, brand, process, and employee roster coverage analysis.
          </p>
        </div>

        <button
          onClick={loadData}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg bg-[#7565E8] px-4 py-2 text-sm font-medium text-white hover:bg-[#6554D7] disabled:opacity-60"
        >
          <RefreshCw size={16} />
          {loading ? "Refreshing..." : "Refresh Data"}
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-gray-800">
            Analytics Filters
          </h2>

          <button
            onClick={resetFilters}
            className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50"
          >
            <Filter size={15} />
            Reset Filters
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <div>
            <label className="mb-1 block text-sm text-gray-600">
              View Scope
            </label>
            <select
              value={scope}
              onChange={(e) => {
                const value = e.target.value;
                setScope(value);

                if (value === "Company") {
                  setPodId("all");
                  setBrandId("all");
                  setProcessId("all");
                  setEmployeeId("all");
                }

                if (value === "Pod") {
                  setBrandId("all");
                  setProcessId("all");
                  setEmployeeId("all");
                }

                if (value === "Brand") {
                  setPodId("all");
                  setProcessId("all");
                  setEmployeeId("all");
                }

                if (value === "Process") {
                  setPodId("all");
                  setEmployeeId("all");
                }

                if (value === "Employee") {
                  setBrandId("all");
                  setProcessId("all");
                }
              }}
              className="w-full rounded-lg border border-gray-200 px-3 py-2"
            >
              {["Company", "Pod", "Brand", "Process", "Employee"].map(
                (value) => (
                  <option key={value} value={value}>
                    {value === "Company"
                      ? "Company-wide"
                      : `${value}-wise`}
                  </option>
                )
              )}
            </select>
          </div>

          {(scope === "Pod" || scope === "Employee") && (
            <div>
              <label className="mb-1 block text-sm text-gray-600">
                Pod
              </label>
              <select
                value={podId}
                onChange={(e) => setPodId(e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-3 py-2"
              >
                <option value="all">All Pods</option>
                {pods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {(scope === "Brand" || scope === "Process") && (
            <div>
              <label className="mb-1 block text-sm text-gray-600">
                Brand
              </label>
              <select
                value={brandId}
                onChange={(e) => setBrandId(e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-3 py-2"
              >
                <option value="all">All Brands</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {scope === "Process" && (
            <div>
              <label className="mb-1 block text-sm text-gray-600">
                Process
              </label>
              <select
                value={processId}
                onChange={(e) => setProcessId(e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-3 py-2"
              >
                <option value="all">All Processes</option>
                {filteredProcesses.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {scope === "Employee" && (
            <div>
              <label className="mb-1 block text-sm text-gray-600">
                Employee
              </label>
              <select
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-3 py-2"
              >
                <option value="all">All Employees</option>
                {filteredEmployees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm text-gray-600">
              Month
            </label>
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="w-full rounded-lg border border-gray-200 px-3 py-2"
            >
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {new Date(2027, i, 1).toLocaleString("en", {
                    month: "long",
                  })}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm text-gray-600">
              Year
            </label>
            <input
              type="number"
              min="2020"
              max="2100"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="w-full rounded-lg border border-gray-200 px-3 py-2"
            />
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[
          {
            title: "Employees Scheduled",
            value: visibleEmployeeCount,
            icon: Users,
          },
          {
            title: "Total Allocations",
            value: visibleAllocations.length,
            icon: CalendarDays,
          },
          {
            title: "Required Staff",
            value: totalRequired,
            icon: Building2,
          },
          {
            title: "Process-Days with Gaps",
            value: processDaysWithGaps,
            icon: AlertTriangle,
          },
          {
            title: "Total Missing Staff",
            value: totalMissingStaff,
            icon: AlertTriangle,
          },
        ].map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.title}
              className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-500">
                  {item.title}
                </p>
                <Icon size={19} className="text-[#7565E8]" />
              </div>

              <p className="mt-3 text-2xl font-bold text-gray-800">
                {item.value}
              </p>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-gray-800">
              Monthly Coverage Overview
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {new Date(year, month - 1).toLocaleString("en", {
                month: "long",
              })}{" "}
              {year} · {coverage.length} operating process-days
            </p>
          </div>

          <p className="text-3xl font-bold text-[#7565E8]">
            {coveragePercent}%
          </p>
        </div>

        <div className="mt-5 h-3 overflow-hidden rounded-full bg-gray-100">
          <div
            className="h-full rounded-full bg-[#7565E8]"
            style={{ width: `${coveragePercent}%` }}
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-5 text-sm text-gray-600">
          <span>{fullyCoveredProcessDays} Fully covered process-days</span>
          <span>{processDaysWithGaps} Process-days with shortage</span>
          <span>Required staff: {totalRequired}</span>
          <span>Actual staff: {totalActual}</span>
          <span>Total missing staff: {totalMissingStaff}</span>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5">
          <div>
            <h2 className="font-semibold text-gray-800">
              Daily Process Coverage
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Required vs actual valid staffing for each operating process and date.
            </p>
          </div>

          <div className="relative">
            <Search
              size={16}
              className="absolute left-3 top-3 text-gray-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search date, brand, process, status..."
              className="w-full rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-sm sm:w-72"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-500">
              <tr>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Brand</th>
                <th className="px-5 py-3">Process</th>
                <th className="px-5 py-3">Required</th>
                <th className="px-5 py-3">Actual</th>
                <th className="px-5 py-3">Shortage</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {filteredCoverage.map((row) => (
                <tr key={`${row.processId}-${row.date}`}>
                  <td className="whitespace-nowrap px-5 py-3">
                    {row.date}
                  </td>
                  <td className="px-5 py-3">{row.brand}</td>
                  <td className="px-5 py-3">{row.process}</td>
                  <td className="px-5 py-3">{row.required}</td>
                  <td className="px-5 py-3">{row.actual}</td>
                  <td className="px-5 py-3">{row.shortage}</td>
                  <td className="px-5 py-3">
                    {row.shortage === 0 ? (
                      <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700">
                        Covered
                      </span>
                    ) : (
                      <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-700">
                        Shortage
                      </span>
                    )}
                  </td>
                </tr>
              ))}

              {filteredCoverage.length === 0 && (
                <tr>
                  <td
                    colSpan="7"
                    className="px-5 py-10 text-center text-gray-500"
                  >
                    {search.trim()
                      ? "No rows match your search."
                      : "No operating process coverage found."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-gray-100 px-5 py-3 text-xs text-gray-500">
          Showing {filteredCoverage.length} of {coverage.length} process-day records.
        </div>
      </div>
    </div>
  );
}
