export type Size = { value: string; inStock: boolean };

// The size chips. Out-of-stock sizes are struck through and not tappable; `error` marks every free chip (none picked).
export function SizePicker({ labelId, describedBy, sizes, value, onChange, error }: {
  labelId: string;
  describedBy?: string;
  sizes: Size[];
  value: string | null;
  onChange: (value: string) => void;
  error?: boolean;
}) {
  return (
    <div className={`sizes${error ? ' is-error' : ''}`} id="sizes" role="group" aria-labelledby={labelId} aria-describedby={describedBy}>
      {sizes.map((s) => (
        <button
          key={s.value}
          type="button"
          className="size"
          aria-pressed={value === s.value}
          disabled={!s.inStock}
          aria-label={s.inStock ? undefined : `${s.value}, habis`}
          onClick={() => onChange(s.value)}
        >
          {s.value}
        </button>
      ))}
    </div>
  );
}
