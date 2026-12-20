
import { useState } from "react";
import Pods from "./pages/Pods";
import Brands from "./pages/Brands";
import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import Dashboard from "./pages/Dashboard";
import Roster from "./pages/Roster";
import Employees from "./pages/Employees";
import Assignments from "./pages/Assignments";
import Processes from "./pages/Processes";
import RosterAnalytics from "./pages/RosterAnalytics";
import Rules from "./pages/Rules";
export default function App() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  function renderPage() {
    switch (activePage) {
      case "Dashboard":
        return <Dashboard />;

      case "Employees":
        return <Employees />;

      case "Pods":
        return <Pods />;

      case "Brands":
        return <Brands />;

      case "Processes":
        return <Processes />;
        
      case "Assignments":
        return <Assignments />;
      
      case "Rules & Availability":
        return <Rules />;

      case "Roster":
        return <Roster />;

      

      case "Roster Analytics":
        return <RosterAnalytics />;

      default:
        return (
          <div className="rounded-xl border border-gray-100 bg-white p-8 shadow-sm">
            <h1 className="text-2xl font-bold text-gray-800">
              {activePage}
            </h1>
            <p className="mt-2 text-sm text-gray-500">
              This section will be implemented next.
            </p>
          </div>
        );
    }
  }

  return (
    <div className="flex min-h-screen bg-[#F7F8FC]">
      <Sidebar
        activePage={activePage}
        setActivePage={setActivePage}
        open={sidebarOpen}
        setOpen={setSidebarOpen}
      />

      <main className="min-w-0 flex-1">
        <Topbar activePage={activePage} setOpen={setSidebarOpen} />

        <div className="mx-auto max-w-[1600px] p-5 sm:p-8">
          {renderPage()}
        </div>
      </main>
    </div>
  );
}
