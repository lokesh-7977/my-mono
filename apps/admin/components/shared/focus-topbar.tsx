import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { AppTopbar } from "./app-topbar";

interface FocusTopbarProps {
  exitHref?: string;
  /** Vendor flows show notifications; onboarding does not. */
  vendorTools?: boolean;
  /** Saves the current step as a draft. Without it there is no Save Draft button. */
  onSaveDraft?: () => void;
  /** Saving: disables Save Draft. */
  saving?: boolean;
}

/** Top bar for long flows: logo, a way out and the account; no sidebar. */
export function FocusTopbar({ exitHref = "/", vendorTools = true, onSaveDraft, saving }: FocusTopbarProps) {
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
          {onSaveDraft && (
            <Button type="button" variant="outline" onClick={onSaveDraft} disabled={saving} className="h-10 cursor-pointer rounded-lg border-primary/20 px-5 font-bold hover:border-primary/40 hover:bg-primary/5">
              Save Draft
            </Button>
          )}
        </>
      }
    />
  );
}
