import { requireSession } from "@/lib/auth/server-session";
import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import { DashboardTopbar } from "@/components/dashboard/dashboard-topbar";

/** Browsing pages: sidebar + full top bar. Long flows live in (editor) with FocusTopbar. */
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  await requireSession();
  return (
    <div className="flex min-h-screen bg-[#F6F8F6F2]">
      <DashboardSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardTopbar />
        {children}
      </div>
    </div>
  );
}
