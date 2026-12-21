"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useChangeDeparture } from "@/api/package/package.services";
import type { Departure } from "@/api/package/package.types";
import { ActionDialog } from "@/components/shared/action-dialog";
import { FormField } from "@/components/shared/form-field";
import FormInput from "@/components/shared/form-input";
import FormTextArea from "@/components/shared/form-textarea";
import { cancelSchema, departureSchema, departureValues, hasSplitPrice, REASON_MAX, toDepartureUpdate, type CancelValues, type DepartureValues } from "./departure.schema";

interface DepartureDialogProps {
  packageId: string;
  departure: Departure;
  onClose: () => void;
}

const dateOf = (departure: Departure) => format(new Date(departure.startDate), "MMM d, yyyy");

/** Change what new bookings pay, and how many seats are on offer. */
export function EditDepartureDialog({ packageId, departure, onClose }: DepartureDialogProps) {
  const split = hasSplitPrice(departure);
  const { control, handleSubmit } = useForm<DepartureValues>({ resolver: zodResolver(departureSchema(departure)), defaultValues: departureValues(departure), mode: "onTouched" });
  const change = useChangeDeparture(packageId);

  const save = (values: DepartureValues) =>
    change.mutate({ scheduleId: departure.id, update: toDepartureUpdate(values, split) }, {
      onSuccess: () => {
        toast.success("Departure updated");
        onClose();
      },
    });

  return (
    <ActionDialog
      title="Edit departure"
      description={`Departure on ${dateOf(departure)}. Existing bookings stay as they are.`}
      saving={change.isPending}
      error={change.error?.message}
      submitLabel="Save changes"
      closeLabel="Back"
      onSubmit={handleSubmit(save)}
      onClose={onClose}
    >
      <FormField control={control} name="price">
        {(field) => <FormInput label={split ? "Adult price (₹)" : "Price per person (₹)"} type="number" required {...field} />}
      </FormField>
      {split && (
        <FormField control={control} name="childPrice">
          {(field) => <FormInput label="Child price (₹)" type="number" required {...field} />}
        </FormField>
      )}
      <FormField control={control} name="groupSize">
        {(field) => <FormInput label="Group size" type="number" required {...field} />}
      </FormField>
    </ActionDialog>
  );
}

/** Cancel a departure nobody has booked. */
export function CancelDepartureDialog({ packageId, departure, onClose }: DepartureDialogProps) {
  const { control, handleSubmit } = useForm<CancelValues>({ resolver: zodResolver(cancelSchema), defaultValues: { reason: "" }, mode: "onTouched" });
  const change = useChangeDeparture(packageId);

  const cancel = ({ reason }: CancelValues) =>
    change.mutate({ scheduleId: departure.id, cancelReason: reason }, {
      onSuccess: () => {
        toast.success("Departure cancelled");
        onClose();
      },
    });

  return (
    <ActionDialog
      title="Cancel this departure?"
      description={`Trekkers will no longer be able to book ${dateOf(departure)}. This can't be undone.`}
      saving={change.isPending}
      error={change.error?.message}
      submitLabel="Cancel departure"
      closeLabel="Keep departure"
      destructive
      onSubmit={handleSubmit(cancel)}
      onClose={onClose}
    >
      <FormField control={control} name="reason">
        {(field) => <FormTextArea label="Reason" maxLength={REASON_MAX} rows={3} inputClassName="resize-none bg-surface" required {...field} />}
      </FormField>
    </ActionDialog>
  );
}
