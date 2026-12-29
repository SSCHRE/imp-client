import type { CSSProperties, ReactNode } from 'react';

interface Props<T> {
  className?: string;
  label: string;
  options: readonly { value: T; label: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
}

export function Segmented<T extends string | number>({ className = 'segmented', label, options, value, onChange }: Props<T>) {
  const index = options.findIndex((option) => option.value === value);
  return (
    <div className={`slider ${className}`} role="group" aria-label={label} style={{ '--n': options.length, '--i': index } as CSSProperties}>
      <span className="slider-thumb" />
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={option.value === value ? 'active' : ''}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
