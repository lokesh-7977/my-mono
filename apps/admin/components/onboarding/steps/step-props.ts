/** What the wizard gives every step: it loads and saves its own data, then calls onNext. */
export interface StepProps {
    /** id of the step's <form>, submitted by its footer button. */
    formId: string;
    /** Go to the next step (after a save, or when nothing changed). */
    onNext: () => void;
    /** Go to the previous step; absent on the first one. */
    onBack?: () => void;
}
