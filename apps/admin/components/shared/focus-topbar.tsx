import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { AppTopbar } from "./app-topbar";

interface FocusTopbarProps {
  exitHref?: string;
  /** Vendor flows that build a draft (create package) show Save Draft and notifications; onboarding does not. */
  vendorTools?: boolean;
}

/** Top bar for long flows: logo, a way out and the account; no sidebar. */
export function FocusTopbar({ exitHref = "/", vendorTools = true }: FocusTopbarProps) {
  return (
    <AppTopbar
      showLogo
      showNotifications={vendorTools}
      actions={
        <>
          <Link href={exitHref} className="flex items-center gap-1.5 text-sm font-semibold text-zinc-600 hover:text-foreground">
            <ArrowLeft className="size-4" />
            Exit
          </Link>
          {vendorTools && (
            <Button variant="outline" className="h-10 rounded-lg border-primary/20 px-5 font-bold hover:border-primary/40 hover:bg-primary/5">
              Save Draft
            </Button>
          )}
        </>
      }
    />
  );
}
