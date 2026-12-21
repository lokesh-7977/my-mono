import Image from "next/image";
import Link from "next/link";

/** Checkout: the logo and a slim footer, nothing that leads away mid-booking. */
export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="mx-auto w-full max-w-360 px-5 py-6">
        <Link href="/" aria-label="Scoutripper home" className="inline-block">
          <Image src="/scoutripper-logo-dark.png" alt="Scoutripper" width={130} height={38} priority />
        </Link>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="">
        <div className="mx-auto flex w-full max-w-360 flex-wrap items-center justify-between gap-2 px-5 py-4 text-xs text-foreground/70">
          <p>© {new Date().getFullYear()} Scoutripper • Made With ❤️ For Responsible Travelers</p>
          <nav className="flex gap-2">
            <Link href="/privacy" className="hover:text-foreground">Privacy</Link>•<Link href="/terms" className="hover:text-foreground">Terms</Link>•<Link href="/sitemap.xml" className="hover:text-foreground">Sitemap</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
