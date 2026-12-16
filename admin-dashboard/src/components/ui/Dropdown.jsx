import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check, Search } from 'lucide-react';

export default function Dropdown({
  label,
  value,
  onChange,
  options = [],
  placeholder = 'Select...',
  disabled = false,
  error = '',
  required = false,
  searchable = false,
}) {
  const [open, setOpen]     = useState(false);
  const [search, setSearch] = useState('');
  const ref                 = useRef(null);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filtered = options.filter(o =>
    o.toLowerCase().includes(search.toLowerCase())
  );

  const selected = value && value !== '';

  const handleSelect = (opt) => {
    onChange(opt);
    setOpen(false);
    setSearch('');
  };

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
          {label}{required && <span className="text-red-400 ml-0.5">*</span>}
        </label>
      )}

      {/* Wrapper — relative so dropdown positions correctly */}
      <div className="relative" ref={ref}>

        {/* Trigger */}
        <button
          type="button"
          disabled={disabled}
          onClick={() => { if (!disabled) setOpen(o => !o); }}
          className={`
            w-full h-11 pl-4 pr-10 rounded-xl border text-sm font-medium text-left
            transition-all outline-none
            ${disabled
              ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
              : error
                ? 'bg-white border-red-300 text-slate-700'
                : selected
                  ? 'bg-white border-orange-400 text-slate-800'
                  : 'bg-white border-slate-300 text-slate-400 hover:border-slate-400'
            }
          `}
        >
          <span>{selected ? value : placeholder}</span>
          <span className={`absolute right-3 top-1/2 -translate-y-1/2 transition-transform duration-200
            ${open ? 'rotate-180' : ''}
            ${disabled ? 'text-slate-300' : selected ? 'text-orange-500' : 'text-slate-400'}`}>
            <ChevronDown size={16} />
          </span>
        </button>

        {/* Dropdown panel */}
        {open && (
          <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">

            {searchable && (
              <div className="p-2 border-b border-slate-100">
                <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-lg">
                  <Search size={13} className="text-slate-400 shrink-0" />
                  <input
                    autoFocus
                    type="text"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search..."
                    className="flex-1 text-xs bg-transparent outline-none text-slate-700 placeholder-slate-400"
                  />
                </div>
              </div>
            )}

            <ul className="max-h-52 overflow-y-auto py-1">
              {filtered.length === 0 ? (
                <li className="px-4 py-3 text-xs text-slate-400 text-center">No results</li>
              ) : (
                filtered.map((opt, i) => {
                  const isSelected = opt === value;
                  return (
                    <li key={i}>
                      <button
                        type="button"
                        onClick={() => handleSelect(opt)}
                        className={`w-full flex items-center justify-between px-4 py-2.5 text-sm text-left transition-colors
                          ${isSelected
                            ? 'bg-orange-50 text-orange-600 font-semibold'
                            : 'text-slate-700 hover:bg-slate-50 font-medium'
                          }`}
                      >
                        <span>{opt}</span>
                        {isSelected && <Check size={14} className="text-orange-500 shrink-0" />}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        )}
      </div>

      {error && (
        <p className="text-xs text-red-500 flex items-center gap-1">
          <span>⚠</span> {error}
        </p>
      )}
    </div>
  );
}
