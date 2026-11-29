import type { InputHTMLAttributes, ReactNode } from 'react';

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string | null | undefined;
  addon?: ReactNode;
}

export function Field({ label, error, addon, id, ...input }: FieldProps) {
  const errorId = error && id ? `${id}-error` : undefined;
  return (
    <label className="field">
      <span className="eyebrow">{label}</span>
      <span className="field__box" data-invalid={error ? 'true' : 'false'}>
        <input id={id} className="field__input" aria-invalid={!!error} aria-describedby={errorId} {...input} />
        {addon}
      </span>
      {error && (
        <span id={errorId} className="field__error" role="alert">
          {error}
        </span>
      )}
    </label>
  );
}
