import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

/** Full-height felt page with a title and optional intro. Used by /login, /join, /report. */
export function FeltPage({
  title,
  intro,
  width = "max-w-sm",
  children,
}: {
  title: string;
  intro?: ReactNode;
  width?: string;
  children: ReactNode;
}) {
  return (
    <div className="felt min-h-screen bg-felt text-cream">
      <main className={`mx-auto ${width} px-4 py-6`}>
        <h1 className="mb-1 text-2xl font-bold text-brass">{title}</h1>
        {intro && <p className="mb-4 text-sm text-cream/75">{intro}</p>}
        {children}
      </main>
    </div>
  );
}

const control =
  "mt-1 block w-full rounded-md border border-brass/40 bg-felt-dark px-3 py-2 text-cream placeholder:text-cream/40 focus:border-brass focus:ring-2 focus:ring-brass/40 focus:outline-none";

/** Labelled text/number/date input. The label is always visible. */
export function Field({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-cream">{label}</span>
      <input {...input} className={control} />
      {hint && <span className="mt-1 block text-xs text-cream/60">{hint}</span>}
    </label>
  );
}

/** Labelled select. */
export function SelectField({
  label,
  children,
  ...select
}: { label: string; children: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-cream">{label}</span>
      <select {...select} className={control}>
        {children}
      </select>
    </label>
  );
}

/** A visible group of radio options with a legend. */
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
      <div className="mt-1 flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className="flex cursor-pointer items-center gap-2 rounded-md border border-brass/40 bg-felt-dark px-3 py-2 has-[:checked]:border-brass has-[:checked]:bg-brass/20"
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              defaultChecked={defaultValue === o.value}
              required
              className="accent-brass"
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
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-md bg-brass px-4 py-2 font-semibold text-felt-dark hover:bg-brass-dark disabled:opacity-60"
    >
      {pending ? pendingText : children}
    </button>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-md border border-red-300/50 bg-red-950/40 px-3 py-2 text-sm text-red-100"
    >
      {children}
    </p>
  );
}

export function FormStatus({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="status" className="rounded-md border border-brass/60 bg-brass/15 p-4">
      <p className="font-semibold text-brass">{title}</p>
      <div className="mt-1 text-sm text-cream">{children}</div>
    </div>
  );
}
