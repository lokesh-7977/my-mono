"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { LockKeyhole } from "lucide-react";
import FormInput from "@/components/shared/form-input";
import FormTextArea from "@/components/shared/form-textarea";
import FormLabel from "@/components/shared/form-label";
import FormError from "@/components/shared/form-error";
import { FormCombobox } from "@/components/shared/form-combobox";
import { FormField } from "@/components/shared/form-field";
import { useDraftForm, type SubmitIntent } from "./use-draft-form";
import { ImageUploadGrid } from "@/components/shared/image-upload-grid";
import ImagePlusIcon from "@/components/icons/image-plus-icon";
import { getDifficultySVG } from "@/components/icons/get-difficulty-icon";
import { useLocation, useLocationSearch } from "@/api/location/location.services";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import type { Difficulty } from "@/api/master-trek/master-trek.types";
import { DIFFICULTY_LABEL } from "./trek-access.config";
import { GALLERY_MAX, INTRO_MAX, TITLE_MAX, basicsDraftSchema, basicsSchema, type BasicsValues } from "./basics.schema";

interface BasicsFormProps {
    /** id of the <form>, so the footer button can submit it. */
    formId: string;
    defaultValues: BasicsValues;
    /** Called with valid values only; a draft may leave required fields empty. */
    onSubmit: (values: BasicsValues, intent: SubmitIntent) => void;
    /** The master trek's difficulty: shown, not editable. */
    difficulty: Difficulty;
    /** Name of the place in defaultValues.locationId (the search results may not include it). */
    locationLabel: string;
    /** The trek's own place: before the vendor types, the list shows the places in its state. */
    trekLocationId: string;
}

export default function BasicsForm({ formId, defaultValues, onSubmit, difficulty, locationLabel, trekLocationId }: BasicsFormProps) {
    const { control, formProps } = useDraftForm<BasicsValues>({
        resolver: zodResolver(basicsSchema),
        draftResolver: zodResolver(basicsDraftSchema),
        defaultValues,
        onSubmit,
    });
    // Region: any place (state, district or town), searched on the server. Before the vendor types,
    // the places inside the trek's state (or the trek's place itself, if it has no state).
    const [placeSearch, setPlaceSearch] = useState("");
    const trekPlace = useLocation(trekLocationId);
    const nearby = trekPlace.data?.breadcrumb.find((place) => place.type === "STATE")?.id ?? trekPlace.data?.id;
    const places = useLocationSearch(useDebouncedValue(placeSearch.trim()), nearby);
    const placeOptions = (places.data ?? []).map((place) => ({
        value: place.id,
        // "Chamoli, Uttarakhand": the closest parent tells same-named places apart.
        label: [place.name, place.parents.at(-1)?.name].filter(Boolean).join(", "),
    }));

    return (
        <form id={formId} {...formProps} noValidate className="space-y-1.5">
            <FormField control={control} name="title">
                {(field) => <FormInput label="Package Name" placeholder="e.g. Hampta Pass Trek with Rishabh" maxLength={TITLE_MAX} required {...field} />}
            </FormField>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <FormField control={control} name="locationId">
                    {(field) => (
                        <FormCombobox
                            label="Region / Town"
                            placeholder="Search a place"
                            searchPlaceholder="Type a state, district or town…"
                            emptyMessage={placeSearch.trim() ? "No place by that name." : "Type to search places."}
                            options={placeOptions}
                            loading={places.isFetching && !places.isFetchingNextPage}
                            selectedLabel={locationLabel}
                            remote={{ onSearchChange: setPlaceSearch, hasMore: places.hasNextPage, onLoadMore: places.fetchNextPage, loadingMore: places.isFetchingNextPage }}
                            required
                            {...field}
                        />
                    )}
                </FormField>
                <FormField control={control} name="distanceKm">
                    {(field) => <FormInput label="Distance" placeholder="0" unit="KM" type="number" required {...field} />}
                </FormField>
            </div>

            {/* Set by the master trek: it decides who may offer the trek (trek-access.config.ts). */}
            <div className="space-y-2">
                <FormLabel label="Difficulty Level" />
                <div className="flex h-13 items-center gap-3 rounded-xl border border-border/60 bg-surface px-4 text-base font-medium">
                    {getDifficultySVG(difficulty.toLowerCase(), "28px", "28px")}
                    {DIFFICULTY_LABEL[difficulty]}
                    <span className="ml-auto flex items-center gap-1 text-xs text-foreground/60">
                        <LockKeyhole className="size-3.5" /> Set by the trek
                    </span>
                </div>
                {/* Not editable, so never an error, but it keeps the same row as the other fields so the spacing matches. */}
                <FormError />
            </div>

            <FormField control={control} name="description">
                {(field) => (
                    <FormTextArea
                        label="Intro"
                        placeholder="Describe the highlights of this trek…"
                        maxLength={INTRO_MAX}
                        inputClassName="h-32.5 resize-none bg-surface"
                        required
                        {...field}
                    />
                )}
            </FormField>

            <div className="space-y-2">
                <FormLabel label="Image Gallery" required />
                <FormField control={control} name="galleryImages">
                    {(field) => <ImageUploadGrid purpose="PACKAGE_GALLERY" maxFiles={GALLERY_MAX} headerIcon={ImagePlusIcon} {...field} />}
                </FormField>
            </div>
        </form>
    );
}
