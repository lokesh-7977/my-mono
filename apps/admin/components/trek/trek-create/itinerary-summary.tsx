import { Clock, Flag, MapPin, Mountain, Pencil, Route } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { itemLabel, type ItineraryItem, type TrekType } from "./itinerary.schema";

interface ItinerarySummaryProps {
    items: ItineraryItem[];
    trekType: TrekType;
    onEdit: () => void;
}

/** The saved itinerary, day by day (or stop by stop), as trekkers will read it. */
export default function ItinerarySummary({ items, trekType, onEdit }: ItinerarySummaryProps) {
    return (
        <div className="space-y-5">
            <div className="flex justify-end">
                <Button type="button" onClick={onEdit} className="h-10 bg-[#F1F5F9] text-sm font-medium text-foreground hover:bg-slate-200">
                    <Pencil /> Edit
                </Button>
            </div>
            {items.map((item, index) => {
                const chips = [
                    item.altitudeFt && { icon: Mountain, text: `${item.altitudeFt} ft` },
                    item.durationHours && { icon: Clock, text: `${item.durationHours} hrs` },
                    item.distanceKm && { icon: Route, text: `${item.distanceKm} km` },
                    item.startLocation && { icon: MapPin, text: item.startLocation },
                    item.endLocation && { icon: Flag, text: item.endLocation },
                ].filter(Boolean) as Array<{ icon: typeof Clock; text: string }>;
                return (
                    <div key={item.id} className="flex flex-col gap-6 md:flex-row">
                        <div className="relative h-50 w-55 shrink-0 overflow-hidden rounded-[20px] bg-surface">
                            {item.image && (
                                // eslint-disable-next-line @next/next/no-img-element -- uploaded to our storage
                                <img src={item.image.url} alt={item.title} className="size-full object-cover" />
                            )}
                            <div className="absolute left-4 top-4 rounded-full bg-primary px-3 py-1 text-caption font-bold uppercase tracking-wider text-white shadow-sm">
                                {itemLabel(trekType, index)}{trekType === "single" && item.time ? ` · ${item.time}` : ""}
                            </div>
                        </div>
                        <div className="flex w-full flex-col justify-center">
                            <h3 className="mb-3 font-bricolage-grotesque text-subheading font-bold text-foreground">{item.title}</h3>
                            <div className="mb-4 flex flex-wrap items-center gap-2">
                                {chips.map(({ icon: Icon, text }) => (
                                    <div key={text} className="flex items-center gap-1.5 rounded-lg bg-slate-100/80 px-3 py-1.5 text-xs font-bold text-slate-700">
                                        <Icon className="size-3.5 text-slate-500" /> {text}
                                    </div>
                                ))}
                            </div>
                            <p className="line-clamp-3 text-body leading-relaxed text-slate-600">{item.description}</p>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
