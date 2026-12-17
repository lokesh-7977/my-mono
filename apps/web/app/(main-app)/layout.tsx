import { TooltipProvider } from "@repo/ui/components/tooltip";
import { Navbar } from "@/components/shared/navbar";

/** Every public page. The navbar lives here, not in the pages, so it stays in place while a page loads. */
export default function MainAppLayout({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider>
      <Navbar />
      {children}
    </TooltipProvider>
  );
}
