import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@repo/ui/components/button";

interface StepActionsProps {
  /** None on the first step. */
  onBack?: () => void;
  /** Why the step's action failed, shown above the buttons. */
  error?: string | null;
  children: ReactNode;
}

/** Back on the left, the step's own button on the right, under a rule. */
export function StepActions({ onBack, error, children }: StepActionsProps) {
  return (
    <div className="mt-6 border-t border-zinc-200 pt-5">
      {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
      <div className="flex items-center justify-end gap-4">
        {onBack && (
          <Button type="button" variant="secondary" onClick={onBack} className="mr-auto h-11 rounded-lg px-4 font-semibold">
            <ArrowLeft /> Back
          </Button>
        )}
        {children}
      </div>
    </div>
  );
}
