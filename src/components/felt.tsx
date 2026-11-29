import { ChevronDown, Loader2 } from "lucide-react";
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Page width presets: sm for forms, md for lists, lg for reading pages. */
export type PageWidth = "sm" | "md" | "lg";

const WIDTHS: Record<PageWidth, string> = {
  sm: "max-w-sm",
  md: "max-w-xl",
  lg: "max-w-2xl",
};

/** Legacy `max-w-*` values that pages still pass to FeltPage. */
const LEGACY_WIDTHS: Record<string, PageWidth> = {
  "max-w-sm": "sm",
  "max-w-md": "sm",
  "max-w-xl": "md",
  "max-w-2xl": "lg",
};

function widthClass(width: string): string {
  if (width in WIDTHS) return WIDTHS[width as PageWidth];
  const preset = LEGACY_WIDTHS[width];
  return preset ? WIDTHS[preset] : width;
}

/** Centred page column. The felt background comes from <body>. */
export function PageContainer({
  width = "sm",
  className,
  children,
}: {
  width?: PageWidth;
  className?: string;
  children: ReactNode;
}) {
  return <div className={cn("mx-auto w-full px-4 py-6", WIDTHS[width], className)}>{children}</div>;
}

/** Page title in the display font, with an optional intro line. */
export function PageHeader({ title, intro }: { title: string; intro?: ReactNode }) {
  return (
    <div className="mb-4">
      <h1 className="font-display text-3xl leading-tight font-bold tracking-wide text-brass">
        {title}
      </h1>
      {intro && <p className="mt-1 text-sm text-muted-foreground">{intro}</p>}
    </div>
  );
}

/**
 * Titled page. `width` takes a preset (sm/md/lg) or one of the legacy `max-w-*` classes.
 * Used by /login, /join, /report and most list pages.
 */
export function FeltPage({
  title,
  intro,
  width = "sm",
  children,
}: {
  title: string;
  intro?: ReactNode;
  width?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("mx-auto w-full px-4 py-6 text-cream", widthClass(width))}>
      <PageHeader title={title} intro={intro} />
      {children}
    </div>
  );
}

/** Labelled text/number/date input. The label is always visible. */
export function Field({
  label,
  hint,
  className,
  ...input
}: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Label className="block space-y-1.5 leading-normal select-auto">
      <span className="block text-sm font-medium text-cream">{label}</span>
      <Input {...input} className={cn("bg-felt-dark text-cream", className)} />
      {hint && <span className="block text-xs font-normal text-muted-foreground">{hint}</span>}
    </Label>
  );
}

/** Labelled native select, styled like Input. */
export function SelectField({
  label,
  children,
  className,
  ...select
}: { label: string; children: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <Label className="block space-y-1.5 leading-normal select-auto">
      <span className="block text-sm font-medium text-cream">{label}</span>
      <span className="relative block">
        <select
          {...select}
          className={cn(
            "h-10 w-full appearance-none rounded-lg border border-input bg-felt-dark py-2 pr-9 pl-3 text-base text-cream transition-colors outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/60 disabled:opacity-50 md:text-sm",
            className,
          )}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-brass"
        />
      </span>
    </Label>
  );
}

/** A visible group of radio options with a legend, shown as segmented pill cards. */
export function RadioGroup({
  legend,
  name,
  options,
  defaultValue,
}: {
  legend: string;
  name: string;
  options: { value: string; label: string }[];
  defaultValue?: string;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-cream">{legend}</legend>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className="flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-input bg-felt-dark px-4 py-2 text-sm transition-colors hover:border-brass/70 has-[:checked]:border-brass has-[:checked]:bg-brass/20 has-[:checked]:text-brass has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              defaultChecked={defaultValue === o.value}
              required
              className="accent-brass outline-none"
            />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function SubmitButton({
  pending,
  children,
  pendingText,
}: {
  pending: boolean;
  children: ReactNode;
  pendingText: string;
}) {
  return (
    <Button type="submit" size="lg" disabled={pending} className="w-full">
      {pending ? (
        <>
          <Loader2 aria-hidden className="animate-spin" />
          {pendingText}
        </>
      ) : (
        children
      )}
    </Button>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  return (
    <Alert
      variant="destructive"
      role="alert"
      className="border-destructive/50 bg-destructive/10 px-3 py-2"
    >
      <AlertDescription className="text-destructive">{children}</AlertDescription>
    </Alert>
  );
}

export function FormStatus({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Alert role="status" className="border-brass/60 bg-brass/15 p-4">
      <AlertTitle className="font-semibold text-brass">{title}</AlertTitle>
      <AlertDescription className="text-cream">{children}</AlertDescription>
    </Alert>
  );
}
