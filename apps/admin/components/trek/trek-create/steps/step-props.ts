import type { TrekItems } from "../trek-select-step";

/** What the wizard gives the steps after Select Trek: the draft and its trek. Each step saves, then calls onNext. */
export interface DraftStepProps {
    formId: string;
    draftId: string;
    /** The master trek the package is built on (from the Select Trek step). */
    trek: TrekItems;
    onNext: () => void;
    onBack: () => void;
    /** The last step's "Save as Draft": saved, but stop short of publishing. */
    onSaveDraft?: () => void;
}
