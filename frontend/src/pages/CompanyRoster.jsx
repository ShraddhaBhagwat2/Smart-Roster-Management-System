
import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  CalendarDays,
  Users,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Search,
  Filter,
} from "lucide-react";

import api from "../services/api";

export default function CompanyRoster() {
  const [year, setYear] = useState(2027);
  const [month, setMonth] = useState(1);

  const [allocations, setAllocations] = useState([]);
  const [brands, setBrands] = useState([]);
  const [processes, setProcesses] = useState([]);
  const [workingRules, setWorkingRules] = useState([]);
  const [dailyStaffingRules, setDailyStaffingRules] = useState([]);
  const [holidays, setHolidays] = useState([]);

  const [brandFilter, setBrandFilter] = useState("all");
  const [processFilter, setProcessFilter] = useState("all");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [
        allocationResponse,
        brandResponse,
        processResponse,
        workingRuleResponse,
        staffingRuleResponse,
        holidayResponse,
      ] = await Promise.all([
        api.get("/roster-allocations/"),
        api.get("/brands/"),
        api.get("/processes/"),
        api.get("/working-rules/"),
        api.get("/daily-staffing-rules/"),
        api.get("/holidays/"),
      ]);

      setAllocations(allocationResponse.data);
      setBrands(brandResponse.data);
      setProcesses(processResponse.data);
      setWorkingRules(workingRuleResponse.data);
      setDailyStaffingRules(staffingRuleResponse.data);
      setHolidays(holidayResponse.data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to load company roster data. Please check the backend."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const monthName = new Date(year, month - 1, 1).toLocaleString(
    "en-US",
    { month: "long" }
  );

  const daysInMonth = new Date(year, month, 0).getDate();

  const monthAllocations = useMemo(() => {
    return allocations.filter((allocation) => {
      const allocationDate = new Date(
        `${allocation.date}T00:00:00`
      );

      return (
        allocationDate.getFullYear() === year &&
        allocationDate.getMonth() + 1 === month
      );
    });
  }, [allocations, year, month]);

  const holidayDates = useMemo(() => {
    return new Set(
      holidays.map((holiday) =>
        holiday.date || holiday.holiday_date
      )
    );
  }, [holidays]);

  const coverageRows = useMemo(() => {
    const rows = [];

    for (const process of processes) {
      if (process.active === false) continue;

      const brand = brands.find(
        (item) => item.id === process.brand_id
      );

      const workingRule = workingRules.find(
        (rule) => rule.process_id === process.id
      );

      if (!workingRule) continue;

      for (let day = 1; day <= daysInMonth; day++) {
        const dateString = `${year}-${String(month).padStart(
          2,
          "0"
        )}-${String(day).padStart(2, "0")}`;

        const date = new Date(`${dateString}T00:00:00`);
        const weekday = (date.getDay() + 6) % 7;
        const isHoliday = holidayDates.has(dateString);

        let isOperating = true;

        if (workingRule.operating_mode === "EXCEPT_HOLIDAYS") {
          isOperating = !isHoliday;
        }

        if (
          workingRule.operating_mode === "SUNDAY_HOLIDAY_OFF"
        ) {
          isOperating = weekday !== 6 && !isHoliday;
        }

        if (
          Array.isArray(workingRule.operating_days) &&
          workingRule.operating_days.length > 0
        ) {
          isOperating =
            isOperating &&
            workingRule.operating_days.includes(weekday);
        }

        if (!isOperating) continue;

        const staffingRule = dailyStaffingRules.find(
          (rule) =>
            rule.process_id === process.id &&
            rule.date === dateString
        );

        const requiredStaff = staffingRule
          ? staffingRule.minimum_staff
          : workingRule.minimum_staff;

        const dayAllocations = monthAllocations.filter(
          (allocation) =>
            allocation.process_id === process.id &&
            allocation.date === dateString
        );

        const actualStaff = new Set(
          dayAllocations.map(
            (allocation) => allocation.employee_id
          )
        ).size;

        const shortage = Math.max(
          0,
          requiredStaff - actualStaff
        );

        rows.push({
          date: dateString,
          day,
          brandId: process.brand_id,
          brandName: brand?.name || `Brand ${process.brand_id}`,
          processId: process.id,
          processName: process.name,
          requiredStaff,
          actualStaff,
          shortage,
          coveredStaff: Math.min(actualStaff, requiredStaff),
          status: shortage === 0 ? "Covered" : "Shortage",
        });
      }
    }

    return rows;
  }, [
    processes,
    brands,
    workingRules,
    dailyStaffingRules,
    holidayDates,
    monthAllocations,
    year,
    month,
    daysInMonth,
  ]);

  const filteredRows = coverageRows.filter((row) => {
  const matchesBrand =
    brandFilter === "all" ||
    String(row.brandId) === brandFilter;

  const matchesProcess =
    processFilter === "all" ||
    String(row.processId) === processFilter;

  const query = search.trim().toLowerCase();

  const isNumericSearch = /^\d+$/.test(query);

  const matchesSearch =
    !query ||
    (isNumericSearch
      ? String(row.day) === query
      : `${row.brandName} ${row.processName}`
          .toLowerCase()
          .includes(query));

  return matchesBrand && matchesProcess && matchesSearch;
});

  const totalRequired = filteredRows.reduce(
    (sum, row) => sum + row.requiredStaff,
    0
  );

  const totalActual = filteredRows.reduce(
    (sum, row) => sum + row.actualStaff,
    0
  );

  const totalCoveredStaff = filteredRows.reduce(
    (sum, row) => sum + row.coveredStaff,
    0
  );

  const coveredCount = filteredRows.filter(
    (row) => row.status === "Covered"
  ).length;

  const shortageCount = filteredRows.filter(
    (row) => row.status === "Shortage"
  ).length;

  const totalShortage = filteredRows.reduce(
    (sum, row) => sum + row.shortage,
    0
  );

  const coveragePercentage =
    totalRequired === 0
      ? 0
      : Math.round(
          (totalCoveredStaff / totalRequired) * 100
        );

  const monthAllocationCount = monthAllocations.filter(
    (allocation) => {
      const matchesBrand =
        brandFilter === "all" ||
        String(allocation.brand_id) === brandFilter;

      const matchesProcess =
        processFilter === "all" ||
        String(allocation.process_id) === processFilter;

      return matchesBrand && matchesProcess;
    }
  ).length;

  function changeBrand(value) {
    setBrandFilter(value);
    setProcessFilter("all");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">
            Company-wide Roster
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Daily staffing and coverage overview across all brands and processes.
          </p>
        </div>

        <button
          onClick={loadData}
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
          />
          Refresh Data
        </button>
      </div>

      <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-gray-700">
          <Filter size={17} />
          Roster Filters
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <FilterSelect
            label="Month"
            value={month}
            onChange={(value) => setMonth(Number(value))}
            options={Array.from({ length: 12 }, (_, index) => ({
              value: index + 1,
              label: new Date(2000, index, 1).toLocaleString(
                "en-US",
                { month: "long" }
              ),
            }))}
          />

          <FilterSelect
            label="Year"
            value={year}
            onChange={(value) => setYear(Number(value))}
            options={[2026, 2027, 2028].map((item) => ({
              value: item,
              label: item,
            }))}
          />

          <FilterSelect
            label="Brand"
            value={brandFilter}
            onChange={changeBrand}
            options={[
              { value: "all", label: "All Brands" },
              ...brands.map((brand) => ({
                value: String(brand.id),
                label: brand.name,
              })),
            ]}
          />

          <FilterSelect
            label="Process"
            value={processFilter}
            onChange={setProcessFilter}
            options={[
              { value: "all", label: "All Processes" },
              ...processes
                .filter(
                  (process) =>
                    brandFilter === "all" ||
                    String(process.brand_id) === brandFilter
                )
                .map((process) => ({
                  value: String(process.id),
                  label: process.name,
                })),
            ]}
          />
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertTriangle className="mr-2 inline" size={17} />
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-gray-100 bg-white p-12 text-center shadow-sm">
          <RefreshCw
            size={28}
            className="mx-auto animate-spin text-purple-600"
          />
          <p className="mt-3 text-sm text-gray-500">
            Loading company roster...
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              title="Total Allocations"
              value={monthAllocationCount}
              icon={<Users size={21} />}
              color="purple"
            />

            <SummaryCard
              title="Required Staff"
              value={totalRequired}
              icon={<Building2 size={21} />}
              color="blue"
            />

            <SummaryCard
              title="Covered Process-Days"
              value={coveredCount}
              icon={<CheckCircle2 size={21} />}
              color="green"
            />

            <SummaryCard
              title="Coverage Gaps"
              value={shortageCount}
              icon={<AlertTriangle size={21} />}
              color="red"
            />
          </div>

          <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-semibold text-gray-800">
                  Monthly Coverage
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {monthName} {year} · {filteredRows.length} operating process-days
                </p>
              </div>

              <div className="text-2xl font-bold text-gray-800">
                {coveragePercentage}%
              </div>
            </div>

            <div className="mt-4 h-3 overflow-hidden rounded-full bg-gray-100">
              <div
                className="h-full rounded-full bg-purple-600 transition-all"
                style={{ width: `${coveragePercentage}%` }}
              />
            </div>

            <div className="mt-3 flex flex-wrap gap-4 text-xs text-gray-500">
              <span>
                <span className="font-semibold text-green-600">
                  {coveredCount}
                </span>{" "}
                Covered process-days
              </span>

              <span>
                <span className="font-semibold text-red-600">
                  {shortageCount}
                </span>{" "}
                Shortage process-days
              </span>

              <span>
                Actual staff:{" "}
                <span className="font-semibold text-gray-700">
                  {totalActual}
                </span>
              </span>

              <span>
                Staff shortage:{" "}
                <span className="font-semibold text-red-600">
                  {totalShortage}
                </span>
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-semibold text-gray-800">
                Daily Process Coverage
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Required vs actual staff for each operating process and date.
              </p>
            </div>

            <div className="relative w-full sm:max-w-xs">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search brand, process or day..."
                className="w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-purple-500"
              />
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="border-b border-gray-100 bg-gray-50">
                  <tr>
                    <th className="px-5 py-4 font-semibold text-gray-600">
                      Date
                    </th>
                    <th className="px-5 py-4 font-semibold text-gray-600">
                      Brand
                    </th>
                    <th className="px-5 py-4 font-semibold text-gray-600">
                      Process
                    </th>
                    <th className="px-5 py-4 text-center font-semibold text-gray-600">
                      Required
                    </th>
                    <th className="px-5 py-4 text-center font-semibold text-gray-600">
                      Actual
                    </th>
                    <th className="px-5 py-4 text-center font-semibold text-gray-600">
                      Shortage
                    </th>
                    <th className="px-5 py-4 font-semibold text-gray-600">
                      Status
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {filteredRows.map((row) => (
                    <tr
                      key={`${row.processId}-${row.date}`}
                      className="hover:bg-gray-50"
                    >
                      <td className="px-5 py-4 whitespace-nowrap text-gray-600">
                        <div className="flex items-center gap-2">
                          <CalendarDays
                            size={15}
                            className="text-gray-400"
                          />
                          {row.date}
                        </div>
                      </td>

                      <td className="px-5 py-4 font-medium text-gray-700">
                        {row.brandName}
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {row.processName}
                      </td>

                      <td className="px-5 py-4 text-center font-medium text-gray-700">
                        {row.requiredStaff}
                      </td>

                      <td className="px-5 py-4 text-center font-medium text-gray-700">
                        {row.actualStaff}
                      </td>

                      <td className="px-5 py-4 text-center">
                        <span
                          className={
                            row.shortage > 0
                              ? "font-semibold text-red-600"
                              : "text-gray-400"
                          }
                        >
                          {row.shortage}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        {row.status === "Covered" ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-2.5 py-1 text-xs font-medium text-green-700">
                            <CheckCircle2 size={14} />
                            Covered
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700">
                            <AlertTriangle size={14} />
                            Shortage
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}

                  {filteredRows.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-5 py-12 text-center text-gray-500"
                      >
                        No operating process coverage records found for these filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="border-t border-gray-100 px-5 py-3 text-xs text-gray-500">
              Showing {filteredRows.length} process-day records for {monthName} {year}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function FilterSelect({ label, value, onChange, options }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-gray-500">
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-purple-500"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function SummaryCard({ title, value, icon, color }) {
  const colorClasses = {
    purple: "bg-purple-50 text-purple-600",
    blue: "bg-blue-50 text-blue-600",
    green: "bg-green-50 text-green-600",
    red: "bg-red-50 text-red-600",
  };

  return (
    <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-500">
          {title}
        </p>

        <div
          className={`flex h-10 w-10 items-center justify-center rounded-lg ${colorClasses[color]}`}
        >
          {icon}
        </div>
      </div>

      <h3 className="mt-4 text-2xl font-bold text-gray-800">
        {value}
      </h3>
    </div>
  );
}
