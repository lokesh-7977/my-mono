"use client"
import { useState } from "react";
import { useSelectableMasterTreks } from "@/api/master-trek/master-trek.services";
import { useUser } from "@/lib/auth/auth-context";
import { usePackageCreationContexts } from "@/api/package/package.services";
import type { Difficulty, VendorMasterTrek } from "@/api/master-trek/master-trek.types";
import type { PackageDraft } from "@/api/package/package.types";
import type { VendorType } from "@/api/onboarding/onboarding.types";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import TrekSelectStepContent from "./trek-select-step-content";
import TrekSelectStepSidebar from "./trek-select-step-sidebar";
import { ADMIN_MAX_DIFFICULTY, isHarder, maxDifficultyForAny } from "./trek-access.config";

const FEET_PER_METRE = 3.28084;
const toFeet = (metres: number | null) => (metres !== null ? Math.round(metres * FEET_PER_METRE) : null);

/** A master trek as the select step shows it. */
export type TrekItems = {
    id: string;
    title: string;
    bannerImage: string | null;
    distanceKm: number | null;
    durationDays: number;
    maxAltitudeFt: number | null;
    region: string;
    /** Location id of the trek, kept on the package as its region. */
    regionId: string;
    difficulty: Difficulty;
    overview: string;
    /** Harder than the vendor (or any of their teams) may offer: trek-access.config.ts. */
    isLocked: boolean;
};

/** Locked when the trek is harder than the vendor's hardest allowed difficulty; undefined = not known yet (nothing locked). */
function toTrekItem(trek: VendorMasterTrek, maxDifficulty: Difficulty | null | undefined): TrekItems {
    return {
        id: trek.id,
        title: trek.name,
        bannerImage: trek.coverImageUrl,
        distanceKm: trek.distanceKm,
        durationDays: trek.durationDays,
        maxAltitudeFt: toFeet(trek.maxAltitude),
        region: trek.location?.name ?? "",
        regionId: trek.locationId,
        difficulty: trek.difficulty,
        overview: trek.overview || trek.description,
        isLocked: maxDifficulty !== undefined && isHarder(trek.difficulty, maxDifficulty),
    };
}

/** The trek a draft is built on, as the later steps use it. */
export function trekFromDraft({ masterTrek, location }: PackageDraft): TrekItems {
    return {
        id: masterTrek.id,
        title: masterTrek.name,
        bannerImage: masterTrek.coverImageUrl,
        distanceKm: masterTrek.distanceKm,
        durationDays: masterTrek.durationDays,
        maxAltitudeFt: toFeet(masterTrek.maxAltitude),
        region: location?.name ?? "",
        regionId: masterTrek.locationId,
        difficulty: masterTrek.difficulty,
        overview: "",
        isLocked: false,
    };
}

interface TrekSelectStepProps {
    /** The trek to start on, e.g. the draft's when the vendor comes back to change it. */
    initialTrekId?: string;
    onConfirm: (trek: TrekItems) => void;
    /** The draft is being created. */
    confirming?: boolean;
    confirmError?: string | null;
}

export default function TrekSelectStep({ initialTrekId, onConfirm, confirming = false, confirmError = null }: TrekSelectStepProps) {
    const [search, setSearch] = useState("");
    // Admins may use every trek; vendors by their trek role (trek-access.config.ts).
    const isAdmin = useUser().role === "ADMIN";
    const treks = useSelectableMasterTreks(useDebouncedValue(search.trim()), isAdmin);
    const contexts = usePackageCreationContexts({ enabled: !isAdmin });
    // Access follows the account the vendor is acting as. Packages are the vendor's own for now
    // (team accounts come later, see apps/docs/context/team/team-accounts.md), so only their own role counts.
    const own = contexts.data?.find((context) => context.type === "INDIVIDUAL");
    const roles = own ? [own.vendorType as VendorType] : [];
    const checkingAccess = !isAdmin && contexts.isPending;
    const maxDifficulty = isAdmin ? ADMIN_MAX_DIFFICULTY : maxDifficultyForAny(roles);
    const items = (treks.data?.treks ?? []).map((trek) => toTrekItem(trek, checkingAccess ? undefined : maxDifficulty));

    const [selectedId, setSelectedId] = useState<string | null>(initialTrekId ?? null);
    // Until the vendor picks one, the first trek in the list is shown.
    const selectedTrek = items.find((trek) => trek.id === selectedId) ?? items[0] ?? null;

    return (
        <div className="flex flex-1 w-full mx-auto">
            <TrekSelectStepSidebar
                treks={items}
                counts={treks.data?.counts}
                search={search}
                onSearchChange={setSearch}
                loading={treks.isPending}
                error={treks.isError ? treks.error.message : null}
                hasMore={treks.hasNextPage}
                onLoadMore={treks.fetchNextPage}
                loadingMore={treks.isFetchingNextPage}
                onSelectTrek={(trek) => setSelectedId(trek.id)}
                selectedTrekId={selectedTrek?.id ?? null}
            />
            <TrekSelectStepContent
                selectedTrek={selectedTrek}
                loading={treks.isPending}
                checkingAccess={checkingAccess}
                accessError={!isAdmin && contexts.isError ? contexts.error.message : null}
                maxDifficulty={maxDifficulty}
                confirming={confirming}
                confirmError={confirmError}
                onConfirm={onConfirm}
            />
        </div>
    );
}
