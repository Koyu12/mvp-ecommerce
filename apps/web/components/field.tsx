import { type ComponentProps, useId } from 'react';

// A form field: label above (never placeholder-only), optional helper, and an error with its icon.
export function Field({ label, helper, error, id, ...input }: { label: string; helper?: string; error?: string } & ComponentProps<'input'>) {
  const auto = useId();
  const fieldId = id ?? auto;
  const noteId = `${fieldId}-note`;
  return (
    <div className="field">
      <label htmlFor={fieldId}>{label}</label>
      <input
        {...input}
        id={fieldId}
        className={`input${error ? ' is-error' : ''}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || helper ? noteId : undefined}
      />
      {error ? (
        <p className="help error" id={noteId}>
          <i className="ti ti-alert-circle" aria-hidden="true" /> {error}
        </p>
      ) : (
        helper && (
          <p className="help" id={noteId}>
            {helper}
          </p>
        )
      )}
    </div>
  );
}
