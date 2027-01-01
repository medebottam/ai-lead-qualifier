import type { FormEvent, ReactNode } from "react";
import { COMPANY_SIZES } from "../../tools/schema";

export type FormValues = Record<string, string>;

interface FieldProps {
  name: string;
  label: string;
  values: FormValues;
  errors: Record<string, string>;
  onChange: (name: string, value: string) => void;
  hint?: string;
  type?: string;
  required?: boolean;
  maxLength?: number;
  rows?: number;
  options?: readonly string[];
  autoComplete?: string;
}

function Field({
  name,
  label,
  values,
  errors,
  onChange,
  hint,
  rows,
  options,
  ...input
}: FieldProps) {
  const error = errors[name];
  const describedBy = [hint && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(" ");
  const shared = {
    id: name,
    name,
    className: "field-input",
    value: values[name] ?? "",
    required: input.required,
    "aria-invalid": Boolean(error),
    "aria-describedby": describedBy || undefined,
    onChange: (event: { target: { value: string } }) => onChange(name, event.target.value),
  };

  let control: ReactNode;
  if (options) {
    control = (
      <select {...shared}>
        <option value="">Not known</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option} people
          </option>
        ))}
      </select>
    );
  } else if (rows) {
    control = <textarea {...shared} rows={rows} maxLength={input.maxLength} />;
  } else {
    control = <input {...shared} {...input} />;
  }

  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${name}-hint`} className="text-slate mb-2 text-sm">
          {hint}
        </p>
      )}
      {control}
      {error && (
        <p id={`${name}-error`} className="text-error mt-1.5 text-sm font-medium">
          {error}
        </p>
      )}
    </div>
  );
}

export function LeadForm({
  values,
  errors,
  busy,
  onChange,
  onSubmit,
}: {
  values: FormValues;
  errors: Record<string, string>;
  busy: boolean;
  onChange: (name: string, value: string) => void;
  onSubmit: () => void;
}) {
  const field = { values, errors, onChange };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };

  // Our own validation shows the messages, so the browser's pop-ups are turned off.
  return (
    <form noValidate onSubmit={submit}>
      <p className="text-slate">Only the name, company and need are required.</p>

      <fieldset className="mt-6 grid gap-5 sm:grid-cols-2">
        <legend className="sr-only">The lead</legend>
        <Field {...field} name="name" label="Contact name" required maxLength={100} />
        <Field {...field} name="company" label="Company" required maxLength={150} />
        <Field {...field} name="jobTitle" label="Job title" maxLength={100} />
        <Field {...field} name="email" label="Email" type="email" maxLength={200} />
        <Field {...field} name="companySize" label="Company size" options={COMPANY_SIZES} />
        <Field {...field} name="industry" label="Industry" maxLength={100} />
      </fieldset>

      <fieldset className="mt-5 grid gap-5 sm:grid-cols-2">
        <legend className="sr-only">The opportunity</legend>
        <div className="sm:col-span-2">
          <Field
            {...field}
            name="need"
            label="What do they need?"
            hint="In their words if you can: the problem, how often it happens and what it costs."
            required
            rows={4}
            maxLength={2000}
          />
        </div>
        <Field {...field} name="budget" label="Budget" maxLength={100} />
        <Field {...field} name="timeline" label="When do they want to start?" maxLength={100} />
        <div className="sm:col-span-2">
          <Field {...field} name="leadSource" label="Where did they come from?" maxLength={100} />
        </div>
        <div className="sm:col-span-2">
          <Field {...field} name="notes" label="Anything else?" rows={3} maxLength={2000} />
        </div>
      </fieldset>

      <div className="border-line mt-8 flex flex-wrap items-end gap-4 border-t pt-6">
        <div className="min-w-56 flex-1">
          <Field
            {...field}
            name="password"
            label="Access password"
            type="password"
            autoComplete="current-password"
            hint="Live analysis is private. The sample result needs no password."
            required
          />
        </div>
        <button type="submit" className="button button-primary w-full sm:w-auto" disabled={busy}>
          {busy ? "Analyzing…" : "Analyze lead"}
        </button>
      </div>
    </form>
  );
}
