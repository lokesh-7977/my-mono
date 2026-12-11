import { Loader2, LockKeyhole, MapPin, Mountain } from "lucide-react";
import Clock from "@/components/icons/clock";
import Elevation from "@/components/icons/elevation";
import { getDifficultySVG } from "@/components/icons/get-difficulty-icon";
import { Button } from "@repo/ui/components/button";
import type { Difficulty } from "@/api/master-trek/master-trek.types";
import type { TrekItems } from "./trek-select-step";
import { DIFFICULTY_LABEL, certificatesNeededFor } from "./trek-access.config";

type StepContentProps = {
    selectedTrek: TrekItems | null;
    loading: boolean;
    /** Still loading what the vendor may offer: Select waits for it. */
    checkingAccess: boolean;
    accessError: string | null;
    /** The hardest difficulty the vendor may offer, for the locked message. */
    maxDifficulty: Difficulty | null;
    onConfirm: (trek: TrekItems) => void
    confirming: boolean;
    confirmError: string | null;
}

export default function TrekSelectStepContent({ selectedTrek, loading, checkingAccess, accessError, maxDifficulty, onConfirm, confirming, confirmError }: StepContentProps) {
    if (!selectedTrek) {
        return (
            <div className="flex-1 flex px-4 pt-4">
                <div className="mb-4 flex flex-1 items-center justify-center gap-2 rounded-lg border border-border bg-white text-sm text-foreground/60" role="status">
                    {loading ? <><Loader2 className="size-4 animate-spin" /> Loading treks…</> : "Pick a trek from the list to see its details."}
                </div>
            </div>
        );
    }
    const {
        title,
        bannerImage,
        region,
        isLocked,
        difficulty,
        maxAltitudeFt,
        durationDays,
        overview,
    } = selectedTrek;
    // isLocked is false until access is known; Select waits for it.
    const isTrekLocked = isLocked;
    return (
        <div className="flex-1 flex flex-col px-4 pt-4">
            {/* <div className="flex-1 h-[calc(100dvh-68px)] overflow-y-auto flex flex-col px-4 pt-4"> */}
            <div className="flex-1 shrink-0 w-full bg-white rounded-lg border border-border flex flex-col justify-between gap-20 mb-4">
                <div className="p-8 pb-0">
                    <div className="flex justify-between items-center">
                        <h2 className="text-2xl font-bold flex items-center gap-4">
                            {title}
                            {isTrekLocked && <span className="text-micro opacity-60 font-medium flex items-center gap-1 uppercase white rounded-full py-[1.5px] px-2 bg-black w-fit text-white">
                                <LockKeyhole className="size-3 shrink-0" />
                                <span className="pt-px">
                                    Locked
                                </span>
                            </span>}
                        </h2>
                        {region && (
                            <p className="text-sm text-primary flex items-center gap-1 min-w-0">
                                <MapPin className="size-3.5 text-primary shrink-0" />
                                <span className="truncate">{region}</span>
                            </p>
                        )}
                    </div>
                    {bannerImage ? (
                        // eslint-disable-next-line @next/next/no-img-element -- trek cover from our storage
                        <img
                            className="w-full object-cover object-center rounded-lg mt-3 h-70"
                            src={bannerImage}
                            alt={title}
                        />
                    ) : (
                        <div className="mt-3 flex h-70 w-full items-center justify-center rounded-lg bg-surface text-foreground/30"><Mountain className="size-10" /></div>
                    )}

                    <div className="mt-4 grid grid-cols-3 gap-5 border-b pb-4">
                        {
                            [
                                {
                                    icon: <Clock width="36px" height="36px" color={"var(--color-primary)"} />,
                                    label: "Duration",
                                    value: durationDays,
                                    unit: " days"
                                },
                                {
                                    icon: <Elevation width="36px" height="36px" color={"var(--color-primary)"} />,
                                    label: "Altitude",
                                    value: maxAltitudeFt ?? "—",
                                    unit: maxAltitudeFt !== null ? " ft" : ""
                                },
                                {
                                    icon: getDifficultySVG(difficulty.toLowerCase(), "36px", "36px"),
                                    label: "Difficulty Level",
                                    value: DIFFICULTY_LABEL[difficulty],
                                }
                            ].map((item, index) => {
                                return <div key={index} className="group flex justify-between pl-2">
                                    <div>
                                        {item.icon}
                                        <p className="flex flex-col mt-2">
                                            <span className="uppercase font-medium text-xs">{item.label}</span>
                                            <span className="text-base font-semibold">{item.value}{item.unit}</span>
                                        </p>
                                    </div>

                                    <div className="border h-1/2 my-auto group-last:hidden" />
                                </div>
                            })
                        }
                    </div>

                    <div className="mt-4">
                        <h4 className="text-xl font-bold">Overview</h4>
                        <p className="text-base mt-1 whitespace-pre-line">{overview}</p>
                    </div>
                </div>

                <div className="sticky bottom-0 z-10 bg-white px-8 pb-6 rounded-b-lg mt-auto">
                    {
                        !isTrekLocked
                            ? <div className="pt-4 border-t flex items-center gap-4">
                                {confirmError && <p role="alert" className="text-sm text-danger-red">{confirmError}</p>}
                                <Button disabled={checkingAccess || isLocked || confirming}
                                    onClick={() => !isLocked && onConfirm(selectedTrek)}
                                    className="ml-auto h-11 px-4 cursor-pointer hover:bg-primary-300">
                                    {confirming ? "Creating draft…" : "Select & Continue"}
                                </Button>
                            </div>
                            : <div className="border rounded-2xl px-5 py-4 mt-4 flex items-start gap-3">
                                <LockKeyhole className="size-5 shrink-0 text-foreground/60" />
                                <div className="text-sm">
                                    <p className="font-semibold">{DIFFICULTY_LABEL[difficulty]} treks need {certificatesNeededFor(difficulty).join(", ")}.</p>
                                    <p className="mt-1 text-foreground/70">
                                        {accessError
                                            ? `Couldn't check what you can offer: ${accessError}`
                                            : maxDifficulty
                                                ? `With your certificates you can offer treks up to ${DIFFICULTY_LABEL[maxDifficulty]}. A team with a qualified member can offer it.`
                                                : "Trek packages are for Local Trail Guides, Trek Leaders and Mountaineers. Ask for a trek role to offer treks."}
                                    </p>
                                </div>
                            </div>
                    }
                </div>
            </div>

        </div>
    )
}