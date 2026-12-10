"use client";

import Link from "next/link";
import { ArrowRight, Award, CheckCircle2, Clock, Eye, FileText, Footprints, Loader2, Lock, MapPin, UserRound } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { FocusTopbar } from "@/components/shared/focus-topbar";
import { WEB_URL } from "@/lib/web-url";
import { useUser } from "@/lib/auth/auth-context";
import {
    useCertifications,
    useExperiences,
    useOnboardingProfile,
    useSubmitOnboarding,
    useVendorProfile,
} from "@/api/onboarding/onboarding.services";
import { ROLE_EDITABLE_STATUSES, type Certification } from "@/api/onboarding/onboarding.types";
import { findRole } from "../onboarding-roles";
import { DOCUMENT_TYPES, isDocumentType } from "../certificate.config";
import type { RoleValues } from "../role.schema";
import { ReviewChip, ReviewSection, ReviewStat } from "./review-section";
import { missingSections } from "./missing-sections";
import { stepHref } from "../onboarding-steps";

const yearOf = (iso: string | null) => (iso ? new Date(iso).getUTCFullYear() : null);
const dateOf = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** "Professional Certification · Issued 2019 · Expires 3 Mar 2028" */
function documentDetails(doc: Certification) {
    const type = doc.documentType && isDocumentType(doc.documentType) ? DOCUMENT_TYPES[doc.documentType].label : null;
    const issued = yearOf(doc.issuedAt);
    return [type, issued && `Issued ${issued}`, doc.expiresAt ? `Expires ${dateOf(doc.expiresAt)}` : null, doc.issuingOrganization].filter(Boolean).join(" · ");
}

/**
 * The last onboarding page: everything the vendor entered, as trekkers will see it,
 * with links back to each step and the Submit for Review button (POST /onboarding/submit).
 */
export function OnboardingReview() {
    const profile = useOnboardingProfile();
    const vendor = useVendorProfile();
    const experiences = useExperiences();
    const documents = useCertifications();
    const submit = useSubmitOnboarding();
    const user = useUser();

    const loading = profile.isPending || vendor.isPending || experiences.isPending || documents.isPending;
    const status = vendor.data?.verificationStatus;
    // Editing (and submitting) is allowed while the profile is a draft or was sent back.
    const editable = status === undefined || ROLE_EDITABLE_STATUSES.includes(status);
    const role = findRole((vendor.data?.vendorType ?? undefined) as RoleValues["vendorType"] | undefined);
    const state = profile.data?.location?.chain.find((place) => place.type === "STATE")?.name;
    const name = [profile.data?.firstName, profile.data?.lastName].filter(Boolean).join(" ") || profile.data?.name;
    const story = experiences.data?.[0];
    // Checked with each step's own rules; submitting waits until nothing is missing.
    const missing = loading ? [] : missingSections({ profile: profile.data, user, vendor: vendor.data, experiences: experiences.data, documents: documents.data });
    const complete = missing.length === 0;

    return (
        <main className="flex min-h-screen flex-col bg-surface/95">
            <FocusTopbar exitHref={WEB_URL} vendorTools={false} />
            <div className="mx-auto w-full max-w-6xl p-5">
                <nav className="mb-2 text-xs gap-2 flex font-medium text-primary">
                    <Link href="/onboarding" className="hover:underline">Onboarding</Link>
                    <span className="text-foreground/40">{">"}</span>
                    <span>Review</span>
                </nav>
                <h2 className="text-3xl font-bold">Review &amp; Submit Profile</h2>
                <p className="mb-6 text-base">Please review your details below. This is how your profile will appear to trekkers when they search for guides.</p>

                {loading ? (
                    <div className="flex h-60 items-center justify-center gap-2 text-sm text-foreground/60" role="status">
                        <Loader2 className="size-4 animate-spin" />
                        Loading your profile…
                    </div>
                ) : (
                    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_320px]">
                        <div className="space-y-5">
                            <ReviewSection editStep={editable ? "identity" : undefined}>
                                <div className="flex items-center gap-5">
                                    {profile.data?.avatarUrl ? (
                                        // eslint-disable-next-line @next/next/no-img-element -- user upload from our storage
                                        <img src={profile.data.avatarUrl} alt="" className="size-32 rounded-full object-cover" />
                                    ) : (
                                        <div className="flex size-20 items-center justify-center rounded-full bg-surface text-foreground/40"><UserRound className="size-8" /></div>
                                    )}
                                    <div className="space-y-1.5">
                                        <p className="text-xl font-semibold">{name || "Your name"}</p>
                                        {state && <p className="flex items-center gap-1 text-sm text-foreground/60"><MapPin className="size-3.5" />{state}</p>}
                                        <div className="flex flex-wrap gap-2">
                                            {role && <ReviewChip tone="primary">{role.title}</ReviewChip>}
                                            {(profile.data?.languages ?? []).map((language) => <ReviewChip key={language.code}>{language.name}</ReviewChip>)}
                                        </div>
                                    </div>
                                </div>
                            </ReviewSection>

                            <ReviewSection icon={<Footprints className="size-4" />} title="Trekking Experience" editStep={editable ? "experience" : undefined}>
                                <div className="grid grid-cols-2 gap-3">
                                    <ReviewStat label="Treks Led" value={vendor.data?.treksLed ?? "—"} />
                                    <ReviewStat label="Experience" value={vendor.data?.experienceYears != null ? `${vendor.data.experienceYears} Years` : "—"} />
                                </div>
                                {(vendor.data?.regionsWorkedIn.length ?? 0) > 0 && (
                                    <div className="mt-4">
                                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-foreground/50">Regions</p>
                                        <div className="flex flex-wrap gap-2">
                                            {vendor.data!.regionsWorkedIn.map((region) => <ReviewChip key={region}>{region}</ReviewChip>)}
                                        </div>
                                    </div>
                                )}
                            </ReviewSection>

                            <ReviewSection icon={<UserRound className="size-4" />} title="My Experience" editStep={editable ? "experience" : undefined}>
                                {story ? (
                                    <>
                                        <p className="whitespace-pre-line text-sm leading-relaxed">{story.description}</p>
                                        {story.imageUrls.length > 0 && (
                                            <div className="mt-4 flex gap-3">
                                                {story.imageUrls.map((url) => (
                                                    // eslint-disable-next-line @next/next/no-img-element -- user upload from our storage
                                                    <img key={url} src={url} alt="" className="size-24 rounded-xl object-cover" />
                                                ))}
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    <p className="text-sm text-foreground/60">Not added yet.</p>
                                )}
                            </ReviewSection>

                            <ReviewSection icon={<Award className="size-4" />} title="Certifications & Documents" editStep={editable ? "documents" : undefined}>
                                {(documents.data ?? []).length === 0 ? (
                                    <p className="text-sm text-foreground/60">No documents yet.</p>
                                ) : (
                                    <ul className="space-y-3">
                                        {documents.data!.map((doc) => (
                                            <li key={doc.id} className="flex items-center gap-3 rounded-xl bg-surface px-4 py-3">
                                                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary"><FileText className="size-4" /></span>
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate text-sm font-semibold">{doc.title}</p>
                                                    <p className="truncate text-xs text-foreground/60">{documentDetails(doc)}</p>
                                                </div>
                                                <a href={doc.certificateUrl} target="_blank" rel="noreferrer" aria-label={`View ${doc.title}`} className="text-primary hover:text-primary/70">
                                                    <Eye className="size-4" />
                                                </a>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </ReviewSection>
                        </div>

                        <aside className="space-y-4 lg:sticky lg:top-5">
                            {/* Submit only while the profile can still change (none yet, DRAFT or REJECTED); any other status is locked. */}
                            {!editable ? (
                                <div className="rounded-2xl border border-border bg-white p-5">
                                    {status === "APPROVED" ? (
                                        <>
                                            <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="size-5 text-magic-green" />Profile approved</p>
                                            <p className="mt-2 text-sm text-foreground/70">You&apos;re a verified partner. Sign in again if the dashboard doesn&apos;t open.</p>
                                        </>
                                    ) : (
                                        <>
                                            <p className="flex items-center gap-2 font-semibold"><Clock className="size-5 text-primary" />Submitted for review</p>
                                            <p className="mt-2 text-sm text-foreground/70">Our team is verifying your profile and documents. You&apos;ll get an email within 24–72 hours.</p>
                                        </>
                                    )}
                                </div>
                            ) : (
                                <>
                                    {status === "REJECTED" && vendor.data?.rejectionReason && (
                                        <div className="rounded-2xl border border-danger-red/30 bg-danger-red/5 p-5 text-sm">
                                            <p className="font-semibold text-danger-red">Changes requested</p>
                                            <p className="mt-1">{vendor.data.rejectionReason}</p>
                                        </div>
                                    )}
                                    <div className="rounded-2xl border border-magic-green/30 bg-magic-green/5 p-5">
                                        <p className="flex items-center gap-2 text-sm font-semibold"><CheckCircle2 className="size-4 text-magic-green" />What happens next?</p>
                                        <p className="mt-2 text-sm text-foreground/70">Our team will verify your certifications. You will receive an email update within <strong>24–72 hours</strong>.</p>
                                    </div>
                                    {!complete && (
                                        <div className="rounded-2xl border border-border bg-white p-5 text-sm">
                                            <p className="font-semibold">Finish these before submitting</p>
                                            <ul className="mt-2 space-y-1">
                                                {missing.map((section) => (
                                                    <li key={section.step}>
                                                        <Link href={stepHref(section.step)} className="text-primary hover:underline">{section.label}</Link>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}
                                    {submit.error && <p role="alert" className="text-sm text-danger-red">{submit.error.message}</p>}
                                    <Button
                                        type="button"
                                        disabled={submit.isPending || !complete}
                                        onClick={() => submit.mutate()}
                                        className="group h-11 w-full cursor-pointer"
                                    >
                                        {submit.isPending ? "Submitting…" : "Submit for Review"}
                                        <ArrowRight className="size-4 stroke-3 transition-all duration-150 ease-out group-hover:translate-x-1" />
                                    </Button>
                                    {/* Only while something is missing: everything is already saved step by step. */}
                                    {!complete && <Link href={WEB_URL} className="block text-center text-sm font-medium hover:underline">Save &amp; Complete Later</Link>}
                                </>
                            )}
                            <p className="flex items-center justify-center gap-1.5 text-xs text-foreground/50"><Lock className="size-3" />Your data is encrypted &amp; secure</p>
                        </aside>
                    </div>
                )}
            </div>
        </main>
    );
}
