import { useEffect, useMemo, useState } from 'react';

export function usePagedList(items, { search = '', searchFields = [], filters = [], pageSize: initialPageSize = 10 } = {}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const filtered = useMemo(() => {
    const q = String(search || '').trim().toLowerCase();
    return (items || []).filter((item) => {
      for (const f of filters) {
        const val = f.value;
        if (val === '' || val == null || val === 'all') continue;
        const itemVal = typeof f.accessor === 'function' ? f.accessor(item) : item?.[f.accessor];
        if (String(itemVal ?? '') !== String(val)) return false;
      }
      if (!q) return true;
      if (!searchFields.length) return true;
      return searchFields.some((field) => {
        const v = typeof field === 'function' ? field(item) : item?.[field];
        return String(v ?? '').toLowerCase().includes(q);
      });
    });
  }, [items, search, JSON.stringify(filters.map((f) => f.value)), searchFields]);

  useEffect(() => { setPage(1); }, [search, JSON.stringify(filters.map((f) => f.value)), pageSize, items?.length]);

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  return { page: safePage, setPage, pageSize, setPageSize, total, totalPages, filtered, paged };
}
