import { Suspense } from "react";
import { BadgeCheck, ShieldCheck } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { BookingDatesModal } from "./booking-dates-modal";
import { EnquiryModal } from "./enquiry-modal";
import { formatPrice } from "@/lib/format-price";
import type { PackageSchedule } from "@/api/package/package.types";
import type { ChildPolicy } from "@/lib/child-policy";

interface BookingWidgetProps {
    packageId: string;
    startingPrice: number | null;
    currency: string | null;
    schedules: PackageSchedule[];
    childPolicy: ChildPolicy;
}

export default function BookingWidget({ packageId, startingPrice, currency, schedules, childPolicy }: BookingWidgetProps) {
    return (
        <div className="rounded-2xl border border-zinc-200 shadow-soft p-8">
            <div className="flex flex-col gap-5">
                {/* Pricing Row */}
                <div className="flex justify-between items-start">
                    <div className="flex flex-col">
                        <span className="text-xs text-foreground/50 font-medium mb-1">
                            {startingPrice !== null ? "Starting From" : "Dates coming soon"}
                        </span>
                        {startingPrice !== null && (
                            <div className="flex items-baseline gap-2">
                                <span className="text-[24px] text-foreground font-bold leading-none">
                                    {formatPrice(startingPrice, currency ?? undefined)}
                                </span>
                                <span className="text-foreground/50 text-sm font-medium">/ trekker</span>
                            </div>
                        )}
                    </div>
                    <ul className="text-xs text-foreground/50 font-medium space-y-1 text-right mt-1">
                        <li>• GST Included</li>
                        <li>• Insurance added</li>
                        <li>• Pay 20% Partially to book</li>
                    </ul>
                </div>

                <div className="flex flex-col gap-2 mt-2">
                    {schedules.length > 0 && <BookingDatesModal packageId={packageId} schedules={schedules} childPolicy={childPolicy} />}
                    {/* The form prefills the visitor's name, so it waits for the login check; the button looks the same meanwhile. */}
                    <Suspense fallback={<Button variant="secondary" className="w-full h-13.5 rounded-xl text-base font-bold">Send Enquiry</Button>}>
                        <EnquiryModal packageId={packageId} />
                    </Suspense>
                </div>

                {/* Footer Info */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <BadgeCheck className="size-3" />
                        <span className="text-xs font-medium leading-none">Verified Trek Leaders</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <ShieldCheck className="size-3" />
                        <span className="text-xs font-medium leading-none">Safety First</span>
                    </div>
                </div>

                <p className="text-xs text-red-400 font-semibold text-center">
                    No hidden fees. Free cancellation up to 30 days prior.
                </p>
            </div>
        </div>
    )
}
