import { type ComponentProps, type ReactNode, useId } from 'react';

// What a custom control (a select, a textarea) must spread on itself to join the field.
export type ControlProps = { id: string; className: string; 'aria-invalid'?: true; 'aria-describedby'?: string };
type FieldProps = { label: ReactNode; aside?: ReactNode; helper?: string; error?: string; control?: (props: ControlProps) => ReactNode } & Omit<ComponentProps<'input'>, 'className'>;

// A form field: label above (never placeholder-only), optional helper, and an error with its icon.
// An input by default; `control` renders a select or textarea in its place with the same id, state and description.
export function Field({ label, aside, helper, error, id, control, ...input }: FieldProps) {
  const auto = useId();
  const fieldId = id ?? auto;
  const noteId = `${fieldId}-note`;
  const shared: ControlProps = {
    id: fieldId,
    className: `input${error ? ' is-error' : ''}`,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error || helper ? noteId : undefined,
  };
  return (
    <div className="field">
      {aside ? (
        <div className="label-row">
          <label htmlFor={fieldId}>{label}</label>
          {aside}
        </div>
      ) : (
        <label htmlFor={fieldId}>{label}</label>
      )}
      {control ? control(shared) : <input {...input} {...shared} />}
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
