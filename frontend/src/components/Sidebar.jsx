
import {
  LayoutDashboard,
  Users,
  Building2,
  BriefcaseBusiness,
  GitBranch,
  ClipboardList,
  Settings,
  CalendarDays,
  X,
  ChartNoAxesCombined,
} from "lucide-react";

const navigation = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "Employees", icon: Users },
  { name: "Pods", icon: Building2 },
  { name: "Brands", icon: BriefcaseBusiness },
  { name: "Processes", icon: GitBranch },
  { name: "Assignments", icon: ClipboardList },
  { name: "Rules & Availability", icon: Settings },
  { name: "Roster", icon: CalendarDays },
  // { name: "Company-wide Roster", icon: ChartNoAxesCombined },
  // { name: "Pod-wise Roster", icon: CalendarDays },
  // { name: "Brand-wise Roster", icon: BriefcaseBusiness },
  { name: "Roster Analytics", icon: ChartNoAxesCombined },
];

export default function Sidebar({
  activePage,
  setActivePage,
  open,
  setOpen,
}) {
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-[#171B2D] text-white transition-transform duration-300 lg:static lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-[82px] items-center gap-3 border-b border-white/10 px-6">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#7565E8] text-sm font-bold text-white">
            SR
          </div>

          <div>
            <h2 className="text-lg font-bold text-white">SmartRoster</h2>
            <p className="text-xs text-gray-300">
              Management System
            </p>
          </div>

          <button
            className="ml-auto text-gray-300 hover:text-white lg:hidden"
            onClick={() => setOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-7">
          <p className="mb-4 px-3 text-[10px] font-bold tracking-[2px] text-gray-400">
            WORKSPACE
          </p>

          <nav className="space-y-1">
            {navigation.map((item) => {
              const Icon = item.icon;
              const active = activePage === item.name;

              return (
                <button
                  key={item.name}
                  onClick={() => {
                    setActivePage(item.name);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm transition ${
                    active
                      ? "bg-[#7565E8] font-semibold text-white shadow-lg"
                      : "text-gray-200 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon size={19} />
                  <span>{item.name}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3 border-t border-white/10 p-5">
          <div className="grid h-10 w-10 place-items-center rounded-full bg-purple-100 text-sm font-bold text-purple-700">
            AD
          </div>

          <div>
            <p className="text-sm font-semibold text-white">
              Administrator
            </p>
            <p className="text-xs text-gray-300">System Admin</p>
          </div>
        </div>
      </aside>
    </>
  );
}
