"use client";

import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Bell } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import { useUser } from "@/lib/auth/auth-context";
import type { UserRole } from "@/api/auth/auth.types";

const ROLE_LABEL: Record<UserRole, string> = { USER: "Trekker", VENDOR: "Vendor", ADMIN: "Admin" };

interface AppTopbarProps {
  /** Show the logo on the left; dashboard pages have it in the sidebar instead. */
  showLogo?: boolean;
  /** Vendor notifications; off where there is nothing to notify about (onboarding). */
  showNotifications?: boolean;
  /** Left side, after the logo (e.g. search). */
  children?: ReactNode;
  /** Page actions, placed before the bell and user. */
  actions?: ReactNode;
}

/**
 * The one top bar for the admin app. Fixed 68px tall (h-17): sticky sidebars
 * below it offset by that height.
 */
export function AppTopbar({ showLogo = false, showNotifications = true, children, actions }: AppTopbarProps) {
  const user = useUser();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-50 flex h-17 shrink-0 items-center gap-6 border-b border-zinc-200 bg-white px-6 transition-shadow",
        scrolled && "shadow-sm",
      )}
    >
      {showLogo && (
        <Link href="/" className="shrink-0">
          <Image src="/scoutripper-logo-dark.png" alt="Scoutripper" width={140} height={41} priority />
        </Link>
      )}
      {children}

      <div className="ml-auto flex items-center gap-5">
        {actions}

        {showNotifications && (
          <button type="button" aria-label="Notifications" className="relative cursor-pointer text-foreground">
            <Bell className="size-5" />
            <span className="absolute -top-0.5 right-0 size-2 rounded-full bg-destructive ring-2 ring-white" />
          </button>
        )}

        <div className="flex items-center gap-3 border-l border-zinc-200 pl-5">
          {user.avatarUrl ? (
            <Image src={user.avatarUrl} alt={user.name ?? user.email} width={36} height={36} className="size-9 rounded-full object-cover" />
          ) : (
            <span className="flex size-9 items-center justify-center rounded-full bg-primary/15 text-sm font-bold text-primary">
              {(user.name ?? user.email).charAt(0).toUpperCase()}
            </span>
          )}
          <div className="hidden leading-tight sm:block">
            <p className="max-w-32 truncate text-sm font-bold text-foreground">{user.name ?? user.email}</p>
            <p className="text-xs text-primary">{ROLE_LABEL[user.role]}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
