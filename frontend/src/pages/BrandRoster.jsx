
import { useEffect, useMemo, useState } from "react";
import {
  RefreshCw,
  Search,
  Building2,
  Users,
  CalendarDays,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

import api from "../services/api";

export default function BrandRoster() {
  const [brands, setBrands] = useState([]);
  const [processes, setProcesses] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [rules, setRules] = useState([]);
  const [dailyRules, setDailyRules] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [allocations, setAllocations] = useState([]);

  const [brandId, setBrandId] = useState("");
  const [month, setMonth] = useState(4);
  const [year, setYear] = useState(2027);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [
        brandRes,
        processRes,
        employeeRes,
        assignmentRes,
        ruleRes,
        dailyRuleRes,
        holidayRes,
        allocationRes,
      ] = await Promise.all([
        api.get("/brands/"),
        api.get("/processes/"),
        api.get("/employees/"),
        api.get("/assignments/"),
        api.get("/working-rules/"),
        api.get("/daily-staffing-rules/"),
        api.get("/holidays/"),
        api.get("/roster-allocations/"),
      ]);

      setBrands(brandRes.data);
      setProcesses(processRes.data);
      setEmployees(employeeRes.data);
      setAssignments(assignmentRes.data);
      setRules(ruleRes.data);
      setDailyRules(dailyRuleRes.data);
      setHolidays(holidayRes.data);
      setAllocations(allocationRes.data);

      if (!brandId && brandRes.data.length > 0) {
        setBrandId(String(brandRes.data[0].id));
      }
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to load brand roster data."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const selectedBrand = brands.find(
    (b) => String(b.id) === String(brandId)
  );

  const brandProcesses = useMemo(
    () =>
      processes.filter(
        (p) => String(p.brand_id) === String(brandId)
      ),
    [processes, brandId]
  );

  const brandAssignments = assignments.filter(
    (a) => String(a.brand_id) === String(brandId)
  );

  const brandEmployeeIds = [
    ...new Set(brandAssignments.map((a) => a.employee_id)),
  ];

  const brandEmployees = employees.filter(
    (e) => brandEmployeeIds.includes(e.id) && e.active
  );

  const monthDays = new Date(year, month, 0).getDate();

  function getRule(processId) {
    return rules.find(
      (r) => String(r.process_id) === String(processId)
    );
  }

  function isHoliday(dateString) {
    return holidays.some(
      (h) =>
        h.date === dateString ||
        h.holiday_date === dateString
    );
  }

  function isOperating(processId, dateString) {
    const rule = getRule(processId);

    if (!rule) return true;

    const date = new Date(`${dateString}T00:00:00`);
    const day = date.getDay();

    if (rule.operating_mode === "SUNDAY_HOLIDAY_OFF") {
      return day !== 0 && !isHoliday(dateString);
    }

    if (rule.operating_mode === "EXCEPT_HOLIDAYS") {
      return !isHoliday(dateString);
    }

    if (
      rule.operating_days &&
      rule.operating_days.length > 0
    ) {
      return rule.operating_days.includes(day);
    }

    return true;
  }

  function getRequired(processId, dateString) {
    const dailyRule = dailyRules.find(
      (r) =>
        String(r.process_id) === String(processId) &&
        (r.date === dateString ||
          r.allocation_date === dateString)
    );

    if (dailyRule) return dailyRule.minimum_staff;

    const rule = getRule(processId);

    return rule?.minimum_staff || 1;
  }

  const coverage = useMemo(() => {
    const rows = [];

    brandProcesses.forEach((process) => {
      for (let day = 1; day <= monthDays; day++) {
        const dateString = `${year}-${String(month).padStart(
          2,
          "0"
        )}-${String(day).padStart(2, "0")}`;

        if (!isOperating(process.id, dateString)) continue;

        const required = getRequired(process.id, dateString);

        const actual = allocations.filter(
          (a) =>
            String(a.brand_id) === String(brandId) &&
            String(a.process_id) === String(process.id) &&
            a.date === dateString
        ).length;

        rows.push({
          date: dateString,
          brand: selectedBrand?.name || "",
          process: process.name,
          processId: process.id,
          required,
          actual,
          shortage: Math.max(0, required - actual),
        });
      }
    });

    return rows;
  }, [
    brandProcesses,
    allocations,
    brandId,
    month,
    year,
    rules,
    dailyRules,
    holidays,
    selectedBrand,
  ]);

  const totalRequired = coverage.reduce(
    (sum, row) => sum + row.required,
    0
  );

  const totalActual = coverage.reduce(
    (sum, row) => sum + row.actual,
    0
  );

  const totalShortage = coverage.reduce(
    (sum, row) => sum + row.shortage,
    0
  );

  const coveredDays = coverage.filter(
    (row) => row.shortage === 0
  ).length;

  const coveragePercent =
    coverage.length > 0
      ? Math.round((coveredDays / coverage.length) * 100)
      : 0;

  const brandAllocations = allocations.filter(
    (a) =>
      String(a.brand_id) === String(brandId) &&
      a.date?.startsWith(
        `${year}-${String(month).padStart(2, "0")}`
      )
  );

  const filteredCoverage = coverage.filter((row) => {
    const text =
      `${row.date} ${row.brand} ${row.process}`.toLowerCase();

    return text.includes(search.toLowerCase());
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">
            Brand-wise Roster
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Staffing and daily coverage overview for individual brands.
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
        <h2 className="mb-4 font-semibold text-gray-800">
          Brand Roster Filters
        </h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-sm text-gray-600">
              Brand
            </label>
            <select
              value={brandId}
              onChange={(e) => setBrandId(e.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2"
            >
              {brands.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </select>
          </div>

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
            title: "Employees in Brand",
            value: brandEmployees.length,
            icon: Users,
          },
          {
            title: "Total Allocations",
            value: brandAllocations.length,
            icon: CalendarDays,
          },
          {
            title: "Required Staff",
            value: totalRequired,
            icon: Building2,
          },
          {
            title: "Covered Process-Days",
            value: coveredDays,
            icon: CheckCircle2,
          },
          {
            title: "Coverage Gaps",
            value: totalShortage,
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
              Monthly Brand Coverage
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
          <span>{coveredDays} Covered process-days</span>
          <span>{coverage.length - coveredDays} Shortage process-days</span>
          <span>Actual staff: {totalActual}</span>
          <span>Staff shortage: {totalShortage}</span>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5">
          <div>
            <h2 className="font-semibold text-gray-800">
              Daily Brand Process Coverage
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Required vs actual staff for every operating process and date.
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
              placeholder="Search date or process..."
              className="rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-sm"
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
              {filteredCoverage.map((row, index) => (
                <tr key={`${row.processId}-${row.date}-${index}`}>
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
                    No operating process coverage found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
