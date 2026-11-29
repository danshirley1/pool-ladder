"use client";

import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { FormError } from "@/components/felt";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

/**
 * Two-step confirm in an AlertDialog. Confirm is a real submit button inside a `<form action>`
 * (not AlertDialogAction, which would close the dialog before the server action runs). The dialog
 * can't be dismissed while the action is pending; errors show inside it.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  action,
  fields,
  confirmLabel,
  pendingLabel,
  cancelLabel = "Cancel",
  pending,
  error,
  destructive = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactNode;
  title: string;
  description: ReactNode;
  action: (formData: FormData) => void;
  /** Hidden inputs sent with the form. */
  fields: Record<string, string>;
  confirmLabel: string;
  pendingLabel: string;
  cancelLabel?: string;
  pending: boolean;
  error?: string | null;
  destructive?: boolean;
}) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => (pending ? undefined : onOpenChange(next))}>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent className="border border-brass/40 bg-felt-dark text-left">
        <form action={action} className="grid gap-4">
          {Object.entries(fields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <AlertDialogHeader className="place-items-start text-left">
            <AlertDialogTitle className="font-display text-xl font-bold tracking-wide text-brass">
              {title}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-cream/80">{description}</AlertDialogDescription>
          </AlertDialogHeader>
          {error && <FormError>{error}</FormError>}
          <AlertDialogFooter className="border-brass/20 bg-felt/60">
            <AlertDialogCancel disabled={pending} variant="ghost">
              {cancelLabel}
            </AlertDialogCancel>
            <Button
              type="submit"
              disabled={pending}
              variant={destructive ? "destructive" : "default"}
            >
              {pending && <Loader2 aria-hidden className="animate-spin" />}
              {pending ? pendingLabel : confirmLabel}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
