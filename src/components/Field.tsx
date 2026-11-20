import type { ReactNode } from 'react';

interface FieldProps {
  label: string;
  htmlFor: string;
  required?: boolean;
  errors?: string[];
  hint?: string;
  children: ReactNode;
}

/** A label, an input and the validation messages the API returned for it. */
export function Field({ label, htmlFor, required, errors, hint, children }: FieldProps) {
  return (
    <div className={`field${errors && errors.length > 0 ? ' field-invalid' : ''}`}>
      <label htmlFor={htmlFor}>
        {label}
        {required && <span className="required"> *</span>}
      </label>
      {children}
      {hint && !errors?.length && <div className="hint">{hint}</div>}
      {errors?.map((message) => (
        <div key={message} className="field-error">
          {message}
        </div>
      ))}
    </div>
  );
}
