import { ChevronDown, Loader2 } from "lucide-react";
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup as UiRadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

/** Page width presets: sm for forms, md for lists, lg for reading pages. */
/** sm for forms, md for lists, lg for reading pages, xl for wide staff tables (matches the staff nav). */
export type PageWidth = "sm" | "md" | "lg" | "xl";

const WIDTHS: Record<PageWidth, string> = {
  sm: "max-w-sm",
  md: "max-w-xl 2xl:max-w-2xl",
  lg: "max-w-2xl 2xl:max-w-3xl",
  xl: "max-w-3xl 2xl:max-w-4xl",
};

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

/** Titled page with a width preset (sm/md/lg). Used by /login, /join, /report and most list pages. */
export function FeltPage({
  title,
  intro,
  width = "sm",
  children,
}: {
  title: string;
  intro?: ReactNode;
  width?: PageWidth;
  children: ReactNode;
}) {
  return (
    <div className={cn("mx-auto w-full px-4 py-6 text-cream", WIDTHS[width])}>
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

/**
 * A visible group of radio options with a legend, shown as segmented cards. Radix RadioGroup: it
 * renders a hidden native input per option when `name` is set, so the value submits with the form
 * and `required` still blocks an empty submit.
 */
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
  const legendId = `${name}-legend`;
  return (
    <fieldset>
      <legend id={legendId} className="text-sm font-medium text-cream">
        {legend}
      </legend>
      <UiRadioGroup
        name={name}
        required
        defaultValue={defaultValue}
        aria-labelledby={legendId}
        className="mt-1.5 flex flex-wrap gap-2"
      >
        {options.map((o) => {
          const id = `${name}-${o.value}`;
          return (
            <label
              key={o.value}
              htmlFor={id}
              className="flex min-h-12 flex-1 cursor-pointer items-center gap-2.5 rounded-xl border border-input bg-felt-dark px-4 py-2 text-sm font-medium transition-colors hover:border-brass/70 has-data-checked:border-brass has-data-checked:bg-brass/20 has-data-checked:text-brass has-focus-visible:ring-2 has-focus-visible:ring-ring"
            >
              <RadioGroupItem id={id} value={o.value} className="border-brass/60" />
              <span>{o.label}</span>
            </label>
          );
        })}
      </UiRadioGroup>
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

/** Item cards inside a FeltSection: quieter than the section box around them. */
export const SECTION_ITEM = "border border-cream/10 bg-felt-dark/40 px-4 ring-0";
/** An item that wants attention (respond, report, withdraw), still quieter than its section. */
export const SECTION_ITEM_ACTION = "gap-3 border border-brass/40 bg-felt-dark/40 px-4 ring-0";

/**
 * A labelled section as one felt box: the brass heading (plus optional count badge and intro) and
 * the body sit inside. Put item cards inside as children; an empty body is just SectionEmpty, with
 * no second bordered box.
 */
export function FeltSection({
  id,
  title,
  count,
  intro,
  children,
  className,
}: {
  id: string;
  title: ReactNode;
  /** Shown as a badge when above zero. */
  count?: number;
  intro?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-brass/30 bg-felt-dark/70 p-4 text-cream",
        className,
      )}
    >
      <div className="space-y-1">
        <h2
          id={id}
          className="flex items-center gap-2 font-display text-xl font-bold tracking-wide text-brass"
        >
          {title}
          {count !== undefined && count > 0 && (
            <Badge variant="secondary" className="font-sans">
              {count}
            </Badge>
          )}
        </h2>
        {intro && <div className="text-sm text-muted-foreground">{intro}</div>}
      </div>
      {children}
    </section>
  );
}

/** Empty body of a FeltSection: quiet copy and an optional action, no extra border. */
export function SectionEmpty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm text-muted-foreground">{children}</p>
      {action}
    </div>
  );
}
