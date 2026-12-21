"use client";

import type { FormEvent, ReactNode } from "react";
import { Button } from "@repo/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@repo/ui/components/dialog";

interface ActionDialogProps {
  title: string;
  description: string;
  /** The fields, if any. */
  children?: ReactNode;
  saving: boolean;
  error: string | undefined;
  submitLabel: string;
  closeLabel: string;
  destructive?: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}

/** A dialog that confirms an action, with optional fields (a reason, new values). It can't be closed while saving. */
export function ActionDialog({ title, description, children, saving, error, submitLabel, closeLabel, destructive, onSubmit, onClose }: ActionDialogProps) {
  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={onSubmit} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <div>
            {children}
            {error && <p role="alert" className="text-sm text-danger-red">{error}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={saving} className="h-10 px-4">{closeLabel}</Button>
            <Button type="submit" variant={destructive ? "destructive" : "default"} disabled={saving} className="h-10 px-4">{saving ? "Saving…" : submitLabel}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
