import { useMemo, useState } from 'react';
import Table from './Table';
import { SearchInput, Pagination } from './ListControls';

// Adds client-side search, dropdown filters and pagination around any existing Table.
// Keeps all existing page logic intact — drop-in replacement for <Table columns={columns} data={...} />.
export default function PaginatedTable({
  columns,
  data,
  loading,
  emptyMessage,
  searchPlaceholder = 'Search...',
  filters = [],
  pageSize: initialPageSize = 10,
  toolbarRight = null,
  wrap = false,
}) {
  const [q, setQ] = useState('');
  const [filterValues, setFilterValues] = useState({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const setFilter = (key, value) => {
    setFilterValues((p) => ({ ...p, [key]: value }));
    setPage(1);
  };

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const rows = data || [];
    return rows.filter((row) => {
      for (const f of filters) {
        const val = filterValues[f.key];
        if (val === '' || val == null || val === 'all') continue;
        const itemVal = typeof f.accessor === 'function' ? f.accessor(row) : row?.[f.accessor || f.key];
        if (String(itemVal ?? '') !== String(val)) return false;
      }
      if (!needle) return true;
      const searchText = typeof row === 'object'
        ? Object.values(row || {}).map((v) => (typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? ''))).join(' ').toLowerCase()
        : String(row ?? '').toLowerCase();
      return searchText.includes(needle);
    });
  }, [data, q, filterValues, filters]);

  // Auto-populate filter dropdowns from current data when options aren't provided.
  const autoOptions = useMemo(() => {
    const map = {};
    (filters || []).forEach((f) => {
      if (f.options?.length) return;
      const vals = new Set();
      (data || []).forEach((row) => {
        const v = typeof f.accessor === 'function' ? f.accessor(row) : row?.[f.accessor || f.key];
        if (v !== undefined && v !== null && v !== '') vals.add(String(v));
      });
      map[f.key] = Array.from(vals).sort().map((v) => ({ value: v, label: v.replace(/_/g, ' ') }));
    });
    return map;
  }, [data, filters]);
  const optionsFor = (f) => (f.options?.length ? f.options : autoOptions[f.key] || []);

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const table = <Table columns={columns} data={paged} loading={loading} emptyMessage={emptyMessage} />;

  return (
    <div className="space-y-3 min-w-0">
      {(searchPlaceholder || filters.length > 0 || toolbarRight) && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col sm:flex-row gap-2 sm:items-center flex-1 min-w-0">
            <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder={searchPlaceholder} className="sm:w-64 lg:w-72 shrink-0" />
            {filters.map((f) => (
              <select
                key={f.key}
                value={filterValues[f.key] ?? ''}
                onChange={(e) => setFilter(f.key, e.target.value)}
                className="w-full sm:w-auto px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-orange-400"
              >
                <option value="">{f.label}</option>
                {optionsFor(f).map((o) => {
                  const value = typeof o === 'object' ? o.value : o;
                  const label = typeof o === 'object' ? o.label : o;
                  return <option key={value} value={value}>{label}</option>;
                })}
              </select>
            ))}
          </div>
          {toolbarRight}
        </div>
      )}
      {wrap ? <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4">{table}</div> : table}
      <Pagination page={safePage} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
    </div>
  );
}
