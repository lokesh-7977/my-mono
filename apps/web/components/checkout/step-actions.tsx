import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@repo/ui/components/button";

/** Back on the left (none on the first step), the step's own button on the right, under a rule. */
export function StepActions({ onBack, children }: { onBack?: () => void; children: ReactNode }) {
  return (
    <div className="mt-6 flex items-center justify-end gap-4 border-t border-zinc-200 pt-5">
      {onBack && (
        <Button type="button" variant="secondary" onClick={onBack} className="mr-auto h-11 rounded-lg px-4 font-semibold">
          <ArrowLeft /> Back
        </Button>
      )}
      {children}
    </div>
  );
}
