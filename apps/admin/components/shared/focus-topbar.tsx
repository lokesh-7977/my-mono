import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { AppTopbar } from "./app-topbar";

/** Top bar for long flows (create package, onboarding): no sidebar, a way out, Save Draft. */
export function FocusTopbar() {
  return (
    <AppTopbar
      showLogo
      actions={
        <>
          <Link href="/" className="flex items-center gap-1.5 text-sm font-semibold text-zinc-600 hover:text-foreground">
            <ArrowLeft className="size-4" />
            Exit
          </Link>
          <Button variant="outline" className="h-10 rounded-lg border-primary/20 px-5 font-bold hover:border-primary/40 hover:bg-primary/5">
            Save Draft
          </Button>
        </>
      }
    />
  );
}
