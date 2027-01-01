import { useEffect, useState } from 'react';
import { orderAPI } from '../../services/api';
import Table from '../../components/ui/Table';
import PaginatedTable from '../../components/ui/PaginatedTable';
import Badge, { statusColor } from '../../components/ui/Badge';
import { format } from 'date-fns';

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const params = filter ? { status: filter } : {};
      const r = await orderAPI.list(params);
      setOrders(r.data.data);
    } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, [filter]);

  const STATUS_OPTIONS = ['', 'pending_payment', 'confirmed', 'grouped', 'out_for_delivery', 'delivered', 'returned', 'cancelled'];

  const columns = [
    { key: '_id',      label: 'Order ID',  render: (r) => <span className="font-mono text-xs text-slate-500">{r._id.slice(-8).toUpperCase()}</span> },
    { key: 'customer', label: 'Customer',  render: (r) => r.customerId?.name || '—' },
    { key: 'bu',       label: 'BU',        render: (r) => r.businessUnit?.name || '—' },
    { key: 'total',    label: 'Amount',    render: (r) => `₹${r.totalAmount}` },
    { key: 'items',    label: 'Items',     render: (r) => r.items?.length || 0 },
    { key: 'status',   label: 'Status',    render: (r) => <Badge color={statusColor(r.status)}>{r.status.replace(/_/g, ' ')}</Badge> },
    { key: 'date',     label: 'Date',      render: (r) => format(new Date(r.createdAt), 'dd MMM, hh:mm a') },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3 flex-wrap">
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-orange-400"
        >
          <option value="">All Statuses</option>
          {STATUS_OPTIONS.filter(Boolean).map((s) => (
            <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
          ))}
        </select>
        <span className="text-sm text-slate-500">{orders.length} orders</span>
      </div>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4">
        <PaginatedTable
  columns={columns} data={orders} loading={loading} emptyMessage="No orders found."
  searchPlaceholder="Search order / customer / BU / amount..."
  filters={[{ key: 'status', label: 'All statuses', accessor: (r) => r.status }]}
        />
      </div>
    </div>
  );
}
