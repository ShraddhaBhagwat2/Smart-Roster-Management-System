
import { Menu, Bell, ChevronDown } from "lucide-react";

export default function Topbar({ activePage, setOpen }) {
  return (
    <header className="flex h-[72px] items-center justify-between border-b border-gray-200 bg-white px-4 sm:px-8">
      <div className="flex items-center gap-4">
        <button
          onClick={() => setOpen(true)}
          className="text-gray-600 hover:text-primary"
        >
          <Menu size={23} />
        </button>

        <div className="flex items-center gap-2 text-sm">
          <span className="hidden text-gray-400 sm:inline">
            Workspace
          </span>

          <span className="hidden text-gray-300 sm:inline">/</span>

          <span className="font-semibold text-gray-800">
            {activePage}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-5">
        <button className="relative text-gray-500 hover:text-primary">
          <Bell size={20} />
          <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-red-500" />
        </button>

        <div className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-full bg-primary-light text-xs font-bold text-primary">
            AD
          </div>

          <ChevronDown size={16} className="text-gray-500" />
        </div>
      </div>
    </header>
  );
}
