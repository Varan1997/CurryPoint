import { Search } from 'lucide-react';

export function SearchInput({ value, onChange, placeholder = 'Search...', className = '' }) {
  return (
    <div className={`relative w-full ${className}`}>
      <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-orange-400"
      />
    </div>
  );
}

export function Pagination({ page, totalPages, total, pageSize, onPageChange, onPageSizeChange }) {
  if (total <= 0) return null;
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const pages = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, start + 4);
  for (let i = Math.max(1, end - 4); i <= end; i++) pages.push(i);
  return (
    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between mt-3 sm:mt-4 text-xs sm:text-sm">
      <div className="text-slate-500">Showing {from}-{to} of {total}</div>
      <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
        <select
          value={pageSize}
          onChange={(e) => { onPageSizeChange(Number(e.target.value)); onPageChange(1); }}
          className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm"
        >
          {[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n} / page</option>)}
        </select>
        <button disabled={page <= 1} onClick={() => onPageChange(page - 1)} className="px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40">Prev</button>
        {pages.map((p) => (
          <button key={p} onClick={() => onPageChange(p)} className={`px-2.5 sm:px-3 py-1.5 rounded-lg border ${p === page ? 'bg-orange-500 text-white border-orange-500' : 'border-slate-200 bg-white text-slate-700'}`}>{p}</button>
        ))}
        <button disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} className="px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40">Next</button>
      </div>
    </div>
  );
}
