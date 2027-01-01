import { useEffect, useState } from 'react';
import { paymentAPI } from '../../services/api';
import Table from '../../components/ui/Table';
import PaginatedTable from '../../components/ui/PaginatedTable';
import Badge, { statusColor } from '../../components/ui/Badge';
import { format } from 'date-fns';

export default function Payments() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const r = await paymentAPI.list(filter ? { status: filter } : {});
      setPayments(r.data.data);
    } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, [filter]);

  const columns = [
    { key: 'gatewayOrderId', label: 'Gateway Order ID', render: (r) => <span className="font-mono text-xs">{r.gatewayOrderId}</span> },
    { key: 'amount',         label: 'Amount',           render: (r) => `₹${r.amount}` },
    { key: 'provider',       label: 'Gateway',          render: (r) => r.gatewayProvider },
    { key: 'status',         label: 'Status',           render: (r) => <Badge color={statusColor(r.status)}>{r.status}</Badge> },
    { key: 'fee',            label: 'Gateway Fee',      render: (r) => r.gatewayFee ? `₹${r.gatewayFee}` : '—' },
    { key: 'date',           label: 'Date',             render: (r) => format(new Date(r.createdAt), 'dd MMM, hh:mm a') },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
        {['', 'pending', 'success', 'failed'].map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${filter === s ? 'bg-orange-500 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:border-orange-300'}`}
          >
            {s || 'All'}
          </button>
        ))}
        <span className="text-sm text-slate-500 ml-2">{payments.length} records</span>
      </div>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4">
        <PaginatedTable
  columns={columns} data={payments} loading={loading}
  searchPlaceholder="Search gateway order / provider / amount..."
  filters={[{ key: 'status', label: 'All statuses', accessor: (r) => r.status }]}
        />
      </div>
    </div>
  );
}
