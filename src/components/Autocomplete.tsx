import { useState } from 'react';

interface Props {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  placeholder?: string;
  autoFocus?: boolean;
  className?: string;
  id?: string;
  invalid?: boolean;
  describedBy?: string;
}

export default function Autocomplete({
  value,
  onChange,
  options,
  placeholder,
  autoFocus,
  className,
  id,
  invalid,
  describedBy,
}: Props) {
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(-1); // -1: keep what was typed

  const query = value.trim().toLowerCase();
  // Nothing to suggest until you type, or once the name is an exact match.
  const filtered = query === '' || options.some((o) => o.toLowerCase() === query)
    ? []
    : options
        .filter((o) => o.toLowerCase().includes(query))
        .sort((a, b) => Number(b.toLowerCase().startsWith(query)) - Number(a.toLowerCase().startsWith(query)))
        .slice(0, 8);

  function select(opt: string) {
    onChange(opt);
    setOpen(false);
    setCursor(-1);
  }

  return (
    <div className={`relative ${className ?? ''}`}>
      <input
        id={id}
        role="combobox"
        aria-expanded={open && filtered.length > 0}
        aria-controls={id ? `${id}-list` : undefined}
        aria-autocomplete="list"
        aria-invalid={invalid}
        aria-describedby={describedBy}
        value={value}
        autoFocus={autoFocus}
        placeholder={placeholder}
        autoComplete="off"
        className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 h-11 text-base text-gray-100 placeholder-gray-500 focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 aria-[invalid=true]:border-red-400"
        onChange={(e) => {
          onChange(e.target.value);
          setCursor(-1);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (!open || filtered.length === 0) return;
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setCursor((c) => Math.min(c + 1, filtered.length - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setCursor((c) => Math.max(c - 1, -1));
          } else if (e.key === 'Enter') {
            e.preventDefault();
            if (cursor >= 0) select(filtered[cursor]);
            else setOpen(false);
          } else if (e.key === 'Escape') {
            setOpen(false);
          }
        }}
      />
      {open && filtered.length > 0 && (
        <ul id={id ? `${id}-list` : undefined} role="listbox" className="absolute z-20 w-full mt-1 bg-gray-800 border border-gray-700 rounded-lg shadow-xl max-h-64 overflow-y-auto">
          {filtered.map((opt, i) => (
            <li
              key={opt}
              role="option"
              aria-selected={i === cursor}
              onMouseDown={() => select(opt)}
              className={`px-3 py-3 text-base cursor-pointer ${
                i === cursor
                  ? 'bg-blue-700 text-white'
                  : 'text-gray-300 hover:bg-gray-700'
              }`}
            >
              {opt}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
