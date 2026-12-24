import type { ComponentProps, ReactNode } from "react";

type Labels = { label: string; error?: string; hint?: string };
type FieldProps = Labels & ComponentProps<"input">;

export function Field({ label, error, hint, id, name, ...rest }: FieldProps) {
  const fieldId = id ?? name;
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;
  return (
    <div>
      <label htmlFor={fieldId} className="mb-1.5 block text-sm font-medium">{label}</label>
      <input
        id={fieldId} name={name} aria-invalid={Boolean(error)} aria-describedby={describedBy}
        className="min-h-12 w-full rounded-2xl border border-line bg-white px-4 text-base aria-invalid:border-danger"
        {...rest}
      />
      {error ? <p id={`${fieldId}-error`} className="mt-1.5 text-sm text-danger">{error}</p>
        : hint && <p id={`${fieldId}-hint`} className="mt-1.5 text-sm text-mute">{hint}</p>}
    </div>
  );
}

export function Check({ children, error, name, ...rest }: { children: ReactNode; error?: string } & ComponentProps<"input">) {
  return (
    <div>
      <label className="flex min-h-11 items-start gap-3 py-2 text-sm leading-6">
        <input type="checkbox" name={name} aria-invalid={Boolean(error)} aria-describedby={error ? `${name}-error` : undefined}
          className="mt-0.5 size-5 shrink-0 accent-ink" {...rest} />
        <span>{children}</span>
      </label>
      {error && <p id={`${name}-error`} className="text-sm text-danger">{error}</p>}
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "error"; children: ReactNode }) {
  return (
    <div role={tone === "error" ? "alert" : "status"}
      className={`rounded-2xl px-4 py-3 text-sm leading-6 ${tone === "error" ? "bg-red-50 text-danger" : "bg-mist text-ink"}`}>
      {children}
    </div>
  );
}

const control = "w-full rounded-2xl border border-line bg-white px-4 text-base aria-invalid:border-danger";

export function SelectField({ label, error, hint, id, name, children, ...rest }: Labels & ComponentProps<"select">) {
  const fieldId = id ?? name;
  return (
    <div>
      <label htmlFor={fieldId} className="mb-1.5 block text-sm font-medium">{label}</label>
      <select id={fieldId} name={name} aria-invalid={Boolean(error)} aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined} className={`${control} min-h-12`} {...rest}>{children}</select>
      {error ? <p id={`${fieldId}-error`} className="mt-1.5 text-sm text-danger">{error}</p> : hint && <p id={`${fieldId}-hint`} className="mt-1.5 text-sm text-mute">{hint}</p>}
    </div>
  );
}

export function TextArea({ label, error, hint, id, name, ...rest }: Labels & ComponentProps<"textarea">) {
  const fieldId = id ?? name;
  return (
    <div>
      <label htmlFor={fieldId} className="mb-1.5 block text-sm font-medium">{label}</label>
      <textarea id={fieldId} name={name} aria-invalid={Boolean(error)} aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined} className={`${control} min-h-40 py-3 leading-7`} {...rest} />
      {error ? <p id={`${fieldId}-error`} className="mt-1.5 text-sm text-danger">{error}</p> : hint && <p id={`${fieldId}-hint`} className="mt-1.5 text-sm text-mute">{hint}</p>}
    </div>
  );
}
