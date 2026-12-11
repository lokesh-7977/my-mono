import Link from "next/link";
import { CalendarPlus, CircleCheck, CirclePlus, Clock, LayoutPanelLeft, MapPin, Mountain, Signal } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { usePackageDraft } from "@/api/package/package.services";
import { DIFFICULTY_LABEL } from "./trek-access.config";
import type { TrekItems } from "./trek-select-step";

interface SuccessStepProps {
  draftId: string;
  trek: TrekItems;
  /** Start another package from Select Trek. */
  onAddAnother: () => void;
}

/**
 * After the last step.
 *
 * TEMPORARY: "Draft Saved" is a stopgap. The intended default is "Trek Created Successfully! Your
 * listing is now live…": a package is published as soon as its mandatory steps are done, even
 * without departures (trekkers can enquire; departures make it bookable). Today the API refuses to
 * publish without a departure, so nothing here is live yet. Once the backend ships
 * apps/docs/checklists/package/package-create-checklist.md §7, the Inclusions step calls
 * POST /{id}/publish and this screen goes back to the "now live" message, with "Add Departures"
 * as the next step to make it bookable.
 */
export function SuccessStep({ draftId, trek, onAddAnother }: SuccessStepProps) {
  const draft = usePackageDraft(draftId).data;
  const image = draft?.galleryImages?.[0] ?? trek.bannerImage;

  return (
    <div className="mt-17 flex h-[calc(100dvh-68px)] items-center justify-center text-lg text-foreground">
      <div className="flex w-full max-w-140 flex-col items-center">
        <span className="mb-6 rounded-full border-magic-green bg-magic-green/20 p-4">
          <CircleCheck className="size-12.5 text-primary" />
        </span>

        {/* Stopgap until publish without departures ships (see the note above): then "Trek Created Successfully!" / "Your listing is now live". */}
        <p className="mb-2 text-4xl font-bold">Draft Saved</p>
        <span className="mb-6 max-w-[80%] text-center text-base font-medium text-primary">
          Your package is saved as a draft. Add departures to publish it and start taking bookings.
        </span>

        <div className="mb-6 flex w-full items-center gap-4 rounded-md border bg-white p-3">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element -- uploaded to our storage
            <img src={image} alt="" className="size-28 shrink-0 rounded-md object-cover" />
          ) : (
            <div className="flex size-28 shrink-0 items-center justify-center rounded-md bg-surface text-foreground/30"><Mountain className="size-8" /></div>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold">{draft?.title ?? trek.title}</h1>
            <p className="mt-1 text-sm text-primary">
              <MapPin className="mb-0.5 mr-1 inline-block size-3.5 align-middle" />
              {draft?.location?.name ?? trek.region}
            </p>
            <div className="mt-2 flex gap-2">
              <span className="flex h-7 w-fit items-center gap-1 rounded-md border bg-gray-50 px-2 text-sm">
                <Clock className="size-3.5" /> {draft?.durationDays ?? trek.durationDays} Days
              </span>
              <span className="flex h-7 w-fit items-center gap-1 rounded-md border bg-gray-50 px-2 text-sm">
                <Signal className="size-3.5" /> {DIFFICULTY_LABEL[trek.difficulty]}
              </span>
            </div>
          </div>
        </div>

        <Button asChild className="h-12.5 w-full gap-2 text-base">
          <Link href={`/treks/${encodeURIComponent(draftId)}/edit`}>
            <CalendarPlus className="size-4" />
            Add Departures
          </Link>
        </Button>

        <div className="mt-4 flex w-full gap-3">
          <Button asChild variant="outline" className="h-12.5 flex-1 gap-2 text-base">
            <Link href="/">
              <LayoutPanelLeft className="size-4" />
              Go to Dashboard
            </Link>
          </Button>
          <Button type="button" variant="outline" onClick={onAddAnother} className="h-12.5 flex-1 gap-2 text-base">
            <CirclePlus className="size-4" />
            Add Another Trek
          </Button>
        </div>
      </div>
    </div>
  );
}
