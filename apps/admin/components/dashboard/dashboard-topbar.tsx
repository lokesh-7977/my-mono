import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { AppTopbar } from "@/components/shared/app-topbar";

export function DashboardTopbar() {
  return (
    <AppTopbar
      actions={
        <Button asChild className="h-10 gap-1.5 rounded-lg px-4 font-bold">
          <Link href="/treks/new">
            <Plus className="size-4" />
            Add New Trek
          </Link>
        </Button>
      }
    >
      <label className="flex h-10 w-full max-w-82 items-center gap-2 rounded-lg bg-zinc-100 px-3 text-sm text-zinc-500">
        <Search className="size-4" />
        <input type="search" placeholder="Search bookings, treks..." className="w-full bg-transparent outline-none placeholder:text-zinc-400" />
      </label>
    </AppTopbar>
  );
}
