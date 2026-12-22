"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, X } from "lucide-react";
import Image from "next/image";
import { MagicMountainIcon } from "../icons";
import { useAuth, useSession } from "@/lib/auth/auth-context";
import { UserMenu } from "@/components/auth/user-menu";
import { Skeleton } from "./skeleton";

const navLinks = [
  { name: "Trek", href: "/treks" },
  { name: "Experience", href: "/experiences" },
  { name: "Cleanup Drive", href: "/cleanup-drive" },
  { name: "Memories", href: "/memories" },
  { name: "Trekking Gears", href: "/gears" },
  { name: "Resources", href: "/resources" },
];

/** The avatar menu, or Login. Suspends until we know which. */
function AccountButton() {
  const session = useSession();
  const { openLoginModal } = useAuth();

  if (session) return <UserMenu user={session.user} />;

  return (
    <button
      onClick={() => openLoginModal()}
      className="border border-primary text-primary rounded-lg px-6 py-2.5 text-sm font-semibold hover:bg-primary hover:text-white transition-colors duration-200"
    >
      Login
    </button>
  );
}

/** The same choice in the mobile menu. */
function MobileAccountButton({ onPress }: { onPress: () => void }) {
  const session = useSession();
  const { logout, openLoginModal } = useAuth();
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  return (
    <button
      onClick={() => {
        onPress();
        if (session) handleLogout();
        else openLoginModal();
      }}
      className="border border-zinc-300 text-zinc-700 text-center rounded-lg py-3 text-base font-semibold"
    >
      {session ? "Logout" : "Login"}
    </button>
  );
}

export function Navbar() {
  const pathname = usePathname();
  // The navbar stays mounted between pages, so the menu remembers where it was opened: any other page closes it.
  const [menuOpenOn, setMenuOpenOn] = useState<string | null>(null);
  const isMobileMenuOpen = menuOpenOn === pathname;
  const closeMobileMenu = () => setMenuOpenOn(null);

  return (
    <header className="bg-white w-full">
      <div className="w-full max-w-385 mx-auto px-5 lg:px-5 flex items-center justify-between h-22.5">
        <div className="flex items-center gap-5">
          <Link href="/" className="flex items-center">
            <Image src="/scoutripper-logo-dark.png" className="" alt="Logo" width={150} height={44} />
          </Link>
          <button
            className="hidden lg:flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold text-magic-green transition-all hover:scale-[1.02] active:scale-[0.98]"
            style={{
              border: '2.4px solid transparent',
              background: 'linear-gradient(white, white) padding-box, linear-gradient(135deg, #4EC5C1 0%, #28BF70 100%) border-box',
            }}
          >
            <MagicMountainIcon className="size-5 text-magic-green" />
            Ask Genie
          </button>
        </div>

        {/* Center: Navigation Links */}
        <nav className="hidden lg:flex items-center gap-7">
          {navLinks.map((link) => (
            <Link
              key={link.name}
              href={link.href}
              className="text-sm font-semibold text-foreground hover:text-primary transition-colors"
            >
              {link.name}
            </Link>
          ))}
        </nav>

        {/* Right: Actions */}
        <div className="hidden lg:flex items-center gap-3">
          <Link
            href="/community"
            className="bg-primary hover:bg-primary-500 text-white rounded-lg px-6 py-2.5 text-sm font-semibold transition-colors duration-200"
          >
            Join a Community
          </Link>
          {/* Round like the avatar: only logged-in visitors have anything to wait for. */}
          <Suspense fallback={<Skeleton className="size-9 rounded-full" />}>
            <AccountButton />
          </Suspense>
        </div>

        {/* Mobile */}
        <div className="lg:hidden flex items-center gap-3">
          <button
            className="flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-bold text-zinc-800 transition-all active:scale-[0.95]"
            style={{
              border: '2.4px solid transparent',
              background: 'linear-gradient(white, white) padding-box, linear-gradient(135deg, #4EC5C1 0%, #28BF70 100%) border-box',
            }}
          >
            {/* <Sparkles className="w-3.5 h-3.5 text-[#4EC5C1]" /> */}
            <MagicMountainIcon className="w-3.5 h-3.5 text-[#4EC5C1]" />
            Genie
          </button>
          <button
            onClick={() => setMenuOpenOn(isMobileMenuOpen ? null : pathname)}
            className="p-1.5 text-zinc-700"
          >
            {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {isMobileMenuOpen && (
        <div className="lg:hidden bg-white border-t border-zinc-100 p-5 shadow-lg">
          <nav className="flex flex-col gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.name}
                href={link.href}
                className="text-base font-medium text-zinc-700 py-2.5 px-3 rounded-lg hover:bg-zinc-50 transition-colors"
                onClick={closeMobileMenu}
              >
                {link.name}
              </Link>
            ))}
          </nav>
          <div className="flex flex-col gap-2 mt-4 pt-4 border-t border-zinc-100">
            <Link
              href="/community"
              className="bg-[#4EC5C1] text-white text-center rounded-lg py-3 text-base font-semibold"
            >
              Join a Community
            </Link>
            <Suspense fallback={<Skeleton className="h-12.5 rounded-lg" />}>
              <MobileAccountButton onPress={closeMobileMenu} />
            </Suspense>
          </div>
        </div>
      )}
    </header>
  );
}
