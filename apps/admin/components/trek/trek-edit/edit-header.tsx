"use client";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { Ban } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@repo/ui/components/button";
import { useSaveDepartures } from "@/api/package/package.services";
import { plural } from "@/components/activities/activity-facts";
import EditorHeader from "@/components/shared/editor-header";
import { activityHref } from "@/components/trek/trek-create/trek-create-steps";
import { getDateId } from "@/lib/dates";
import { toastValidation } from "@/lib/toast-form-errors";
import BulkCancelModal from "./bulk-cancel-modal";
import { useSchedule } from "./schedule-context";
import { departuresSave, needsSaving, scheduleProblem } from "./schedule-utils";

interface EditHeaderProps {
    packageId: string;
    title: string;
    /** Each departure ends this many days after it starts. */
    durationDays: number;
}

export function EditHeader({ packageId, title, durationDays }: EditHeaderProps) {
    const router = useRouter();
    const { schedules, childPricing, setExpandedId, setSidebarOpen, setStatusFilter, setMonthFilter, triggerFocus } = useSchedule();
    const save = useSaveDepartures(packageId);
    const unsaved = schedules.filter(needsSaving);

    const saveAll = () => {
        const invalid = unsaved.find((schedule) => scheduleProblem(schedule, childPricing));
        if (invalid) {
            toastValidation(`${format(invalid.date, "MMM d, yyyy")} ${scheduleProblem(invalid, childPricing)}.`);
            // Filters could hide it.
            setStatusFilter([]);
            setMonthFilter([]);
            setExpandedId(getDateId(invalid.date));
            setSidebarOpen(true);
            triggerFocus();
            return;
        }
        save.mutate(departuresSave(unsaved, durationDays), {
            onSuccess: () => toast.success(`${plural(unsaved.length, "departure")} saved`),
            onError: (error) => toast.error(error.message),
        });
    };

    const goBack = () => {
        if (unsaved.length > 0 && !window.confirm("Leave without saving? Your changes to the calendar will be lost.")) return;
        router.push(activityHref(packageId));
    };

    return (
        <EditorHeader
            title={title}
            subTitle={`${plural(durationDays, "day")} • ${unsaved.length ? `${unsaved.length} not saved` : "All changes saved"}`}
            actions={
                <>
                    <Button type="button" variant="ghost" onClick={goBack} disabled={save.isPending} className="h-9 rounded-lg px-4 text-sm font-bold text-slate-600">
                        Back
                    </Button>
                    <BulkCancelModal packageId={packageId}>
                        <Button variant="outline" className="h-9 px-4 text-sm font-bold text-slate-600 rounded-lg gap-2 cursor-pointer">
                            <Ban className="w-4 h-4" />
                            Bulk Cancel
                        </Button>
                    </BulkCancelModal>
                    <Button type="button" onClick={saveAll} disabled={save.isPending || unsaved.length === 0} className="h-9 px-4 text-sm font-bold rounded-lg cursor-pointer">
                        {save.isPending ? "Saving…" : "Save"}
                    </Button>
                </>
            }
        />
    );
}
