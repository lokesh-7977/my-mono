"use client";

import type { FormEvent } from "react";
import { toast } from "sonner";
import { useDeleteDraft } from "@/api/package/package.services";
import { ActionDialog } from "@/components/shared/action-dialog";

interface DeleteDraftDialogProps {
  id: string;
  title: string;
  onClose: () => void;
}

/** Confirms deleting a draft. Only drafts can be deleted: a published package is deactivated instead. */
export function DeleteDraftDialog({ id, title, onClose }: DeleteDraftDialogProps) {
  const remove = useDeleteDraft();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    remove.mutate(id, {
      onSuccess: () => {
        toast.success("Draft deleted");
        onClose();
      },
    });
  };

  return (
    <ActionDialog
      title="Delete this draft?"
      description={`"${title}" and everything entered in it will be deleted. This can't be undone.`}
      saving={remove.isPending}
      error={remove.error?.message}
      submitLabel="Delete draft"
      closeLabel="Keep draft"
      destructive
      onSubmit={submit}
      onClose={onClose}
    />
  );
}
