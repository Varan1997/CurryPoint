export default function Input({ label, error, className = '', ...props }) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && <label className="text-sm font-medium text-slate-700">{label}</label>}
      <input
        className={`w-full px-3 py-2.5 rounded-xl border text-sm transition-colors outline-none
          ${error
            ? 'border-red-300 bg-red-50 focus:border-red-400'
            : 'border-slate-200 bg-white focus:border-orange-400'
          } ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}

export function Select({ label, error, options = [], className = '', children, ...props }) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && <label className="text-sm font-medium text-slate-700">{label}</label>}
      <select
        className={`w-full px-3 py-2.5 rounded-xl border text-sm bg-white outline-none transition-colors
          ${error ? 'border-red-300' : 'border-slate-200 focus:border-orange-400'} ${className}`}
        {...props}
      >
        {children ? children : options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}


export function Toggle({ label, checked, onChange, className = '' }) {
  return (
    <label className={`inline-flex items-center gap-3 cursor-pointer ${className}`}>
      <span className="relative inline-flex items-center">
        <input type="checkbox" className="sr-only peer" checked={!!checked} onChange={onChange} />
        <span className="w-10 h-6 bg-slate-200 rounded-full peer-checked:bg-orange-500 transition-colors"></span>
        <span className={`absolute left-1 top-1 w-4 h-4 bg-white rounded-full transition-transform ${checked ? 'translate-x-4' : ''}`}></span>
      </span>
      {label && <span className="text-sm font-medium text-slate-700">{label}</span>}
    </label>
  );
}
