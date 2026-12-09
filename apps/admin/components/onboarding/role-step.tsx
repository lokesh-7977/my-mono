"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import TrekkerIcon from "@/components/icons/trekker-icon";
import { FormField } from "@/components/shared/form-field";
import { roleSchema, type RoleValues } from "./role.schema";

const ROLES: { id: RoleValues["vendorType"]; title: string; description: string; tags: string[] }[] = [
    {
        id: "TREK_LEADER",
        title: "Trek Leader",
        description: "IMF / NIM certified. Leads groups on Himalayan trails. Creates and sells named trek packages.",
        tags: ["BMC/IMF certified", "2 Years Exp", "10% commission"],
    },
    {
        id: "LOCAL_TRAIL_GUIDE",
        title: "Local Trail Guide",
        description: "Deep local trail knowledge. Assists certified leaders or leads day treks on specific verified trails.",
        tags: ["Trail specialist", "Specific trails only", "10% commission"],
    },
    {
        id: "MOUNTAINEER",
        title: "Mountaineer",
        description: "Technical climber and expedition leader. High-altitude, technical routes, peak summits, glacier work.",
        tags: ["Technical routes", "Expedition leader", "IMF affiliation preferred"],
    },
    {
        id: "EXPERIENCE_ORGANIZER",
        title: "Experience Organiser",
        description: "Creates and hosts multi-day trips, weekend getaways, cultural treks, and curated Himalayan experiences.",
        tags: ["Multi-day trips", "Cultural experiences", "Trip planning required"],
    },
    {
        id: "ACTIVITY_HOST",
        title: "Activity Host",
        description: "Hosts specific outdoor activities - rock climbing, rappelling, kayaking, camping, yoga retreats, bird watching.",
        tags: ["Day activities", "Skill-based hosting", "Activity insurance required"],
    },
];

interface RoleStepProps {
    /** id of the <form>, so buttons outside it (the wizard footer) can submit it. */
    formId: string;
    defaultValues: Partial<RoleValues>;
    /** Called with valid values only. */
    onSubmit: (values: RoleValues) => void;
}

export default function RoleStep({ formId, defaultValues, onSubmit }: RoleStepProps) {
    const { control, handleSubmit } = useForm<RoleValues>({
        resolver: zodResolver(roleSchema),
        defaultValues,
        mode: "onTouched",
    });

    return (
        <form id={formId} onSubmit={handleSubmit(onSubmit)} noValidate className="w-full">
            <FormField control={control} name="vendorType">
                {({ value, onChange, error }) => (
                    <>
                        <h3 id="role-label" className="text-lg font-semibold text-foreground mb-6">
                            Select Your Role <span className="text-destructive">*</span>
                        </h3>

                        <div role="radiogroup" aria-labelledby="role-label" aria-invalid={!!error} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {ROLES.map((role) => {
                                const isSelected = value === role.id;
                                return (
                                    <button
                                        key={role.id}
                                        type="button"
                                        role="radio"
                                        aria-checked={isSelected}
                                        onClick={() => onChange(role.id)}
                                        className={cn(
                                            "relative rounded-2xl p-4 border transition-all duration-200 flex flex-col h-full text-left cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-primary",
                                            isSelected ? "border-primary/50 bg-primary/10" : "border-transparent bg-surface/95 hover:border-border hover:bg-[#f1f1f1]",
                                        )}
                                    >
                                        <div className="flex justify-between items-center mb-4 w-full">
                                            <div className="size-10 rounded-[9px] bg-primary-900 flex items-center justify-center text-white shrink-0">
                                                <TrekkerIcon size={21} />
                                            </div>
                                            <div className={cn(
                                                "size-7 rounded-full flex items-center justify-center transition-colors",
                                                isSelected ? "border-[2.6px] border-primary text-primary" : "border border-border bg-white"
                                            )}>
                                                {isSelected && <Check className="w-4 h-4 stroke-3" />}
                                            </div>
                                        </div>

                                        <h4 className={cn("text-base font-bold mb-2 transition-all", isSelected ? "text-primary" : "text-foreground")}>
                                            {role.title}
                                        </h4>

                                        <p className={cn("text-xs font-medium mb-4 leading-relaxed transition-all", isSelected ? "text-foreground" : "text-foreground/80")}>
                                            {role.description}
                                        </p>

                                        <div className="flex flex-wrap gap-2 mb-1">
                                            {role.tags.map((tag) => (
                                                <span
                                                    key={tag}
                                                    className={cn(
                                                        "text-xs font-medium px-2 py-1 rounded-md transition-all",
                                                        isSelected ? "bg-primary-soft text-primary-600" : "bg-primary-900/10 text-foreground"
                                                    )}
                                                >
                                                    {tag}
                                                </span>
                                            ))}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                        <div className="h-5 pt-2">
                            {error && <span className="text-danger-red text-xs">{error}</span>}
                        </div>
                    </>
                )}
            </FormField>
        </form>
    );
}
