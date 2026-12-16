"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/auth-context";
import { CalendarDays, Footprints, IndianRupee, LayoutDashboard, LogOut, User } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/treks", label: "My Activities", icon: Footprints },
  { href: "/bookings", label: "Bookings", icon: CalendarDays },
  { href: "/finance", label: "Finance", icon: IndianRupee },
  { href: "/profile", label: "Profile", icon: User },
];

export function DashboardSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
    router.refresh();
  };

  return (
    <aside className="sticky top-0 hidden h-screen w-62 shrink-0 flex-col border-r border-zinc-200 bg-white lg:flex">
      {/* Same 68px row and padding as AppTopbar, so the logo sits in the same spot on every page. */}
      <div className="flex h-17 shrink-0 items-center border-b border-zinc-200 px-6">
        <Link href="/">
          <Image src="/scoutripper-logo-dark.png" alt="Scoutripper" width={140} height={41} priority />
        </Link>
      </div>

      <nav className="flex flex-col gap-1 px-4 pt-6">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active ? "bg-primary/10 text-primary" : "text-foreground hover:bg-zinc-100",
              )}
            >
              <Icon className="size-4.5" />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="mx-4 mt-auto border-t border-zinc-200 py-4">
        <button type="button" onClick={handleLogout} className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-destructive hover:bg-destructive/5">
          <LogOut className="size-4.5" />
          Log Out
        </button>
      </div>
    </aside>
  );
}
