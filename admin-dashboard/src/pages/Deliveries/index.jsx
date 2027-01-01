import { useEffect, useState } from 'react';
import { deliveryAPI, partnerAPI } from '../../services/api';
import Table from '../../components/ui/Table';
import PaginatedTable from '../../components/ui/PaginatedTable';
import Badge, { statusColor } from '../../components/ui/Badge';
import { format } from 'date-fns';

const fmt = (v) => {
  if (!v) return '-';
  try { return format(new Date(v), 'dd MMM yyyy, hh:mm a'); } catch { return '-'; }
};

export default function Deliveries() {
  const [rows, setRows] = useState([]);
  const [partners, setPartners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [partnerId, setPartnerId] = useState('');
  const [status, setStatus] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const params = {};
      if (partnerId) params.partnerId = partnerId;
      if (status) params.status = status;
      const [dr, pr] = await Promise.all([deliveryAPI.list(params), partners.length ? Promise.resolve(null) : partnerAPI.list()]);
      setRows(dr.data.data || []);
      if (pr) setPartners(pr.data.data || []);
    } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, [partnerId, status]);

  const columns = [
    { key: 'order', label: 'Order', render: (r) => <span className="font-mono text-xs">{String(r.orderId?._id || r.orderId || '').slice(-8).toUpperCase()}</span> },
    { key: 'partner', label: 'Partner', render: (r) => <div><p className="font-medium text-slate-800">{r.partnerId?.name || '-'}</p><p className="text-xs text-slate-400">{r.partnerId?.mobile || ''}</p></div> },
    { key: 'customer', label: 'Customer', render: (r) => <div><p className="font-medium text-slate-800">{r.orderId?.customerId?.name || '-'}</p><p className="text-xs text-slate-400">{r.orderId?.customerId?.mobile || ''}</p></div> },
    { key: 'items', label: 'Items delivered', render: (r) => (
      <div className="space-y-0.5 min-w-[220px]">
        {(r.orderId?.items || []).length === 0 ? <span className="text-slate-400 text-xs">-</span> : (r.orderId.items || []).map((it, idx) => (
          <div key={it._id || idx} className="flex justify-between gap-3 text-xs">
            <span className="text-slate-700 truncate">{it.name || it.menuItem?.name || 'Item'}</span>
            <span className="font-semibold text-slate-900 shrink-0">{it.quantity ?? 0}</span>
          </div>
        ))}
      </div>
    ) },
    { key: 'amount', label: 'Amount', render: (r) => r.orderId?.totalAmount != null ? `Rs. ${r.orderId.totalAmount}` : '-' },
    { key: 'group', label: 'Group', render: (r) => <span className="font-mono text-xs">{String(r.groupId?._id || r.groupId || '').slice(-8).toUpperCase()}</span> },
    { key: 'status', label: 'Status', render: (r) => <Badge color={statusColor(r.status)}>{String(r.status || '').replace(/_/g, ' ')}</Badge> },
    { key: 'time', label: 'Delivered/Updated', render: (r) => fmt(r.deliveredAt || r.updatedAt || r.createdAt) },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <select value={partnerId} onChange={(e) => setPartnerId(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-orange-400">
          <option value="">All partners</option>
          {partners.map((p) => <option key={p._id} value={p._id}>{p.name} ({p.mobile})</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-orange-400">
          <option value="">All statuses</option>
          <option value="pending">pending</option>
          <option value="delivered">delivered</option>
          <option value="returned">returned</option>
        </select>
        <span className="text-sm text-slate-500">{rows.length} record{rows.length !== 1 ? 's' : ''}</span>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4">
        <PaginatedTable
  columns={columns} data={rows} loading={loading} emptyMessage="No delivery records found."
  searchPlaceholder="Search partner / customer / order / items..."
  filters={[{ key: 'status', label: 'All statuses', accessor: (r) => r.status }]}
        />
      </div>
    </div>
  );
}
