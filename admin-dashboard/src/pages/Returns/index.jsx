import { useEffect, useState } from 'react';
import { groupAPI } from '../../services/api';
import Table from '../../components/ui/Table';
import PaginatedTable from '../../components/ui/PaginatedTable';
import Badge, { statusColor } from '../../components/ui/Badge';
import { format } from 'date-fns';

export default function Returns() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const r = await groupAPI.listAll({ status: 'returned' });
        setGroups(r.data.data.filter((g) => g.isReturnedGroup || ['returned','returned_available','returned_claimed','returned_completed'].includes(g.status)));
      } catch {}
      setLoading(false);
    };
    load();
  }, []);

  const columns = [
    { key: '_id',       label: 'Group ID',     render: (r) => <span className="font-mono text-xs">{r._id.slice(-8).toUpperCase()}</span> },
    { key: 'bu',        label: 'BU',           render: (r) => r.businessUnit?.name || '—' },
    { key: 'count',     label: 'Orders',       render: (r) => r.orderCount },
    { key: 'claimed',   label: 'Claimed By',   render: (r) => r.claimedBy?.name || 'Unclaimed' },
    { key: 'status',    label: 'Status',       render: (r) => <Badge color={statusColor(r.status)}>{r.status.replace(/_/g, ' ')}</Badge> },
    { key: 'date',      label: 'Date',         render: (r) => format(new Date(r.createdAt), 'dd MMM, hh:mm a') },
  ];

  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-500">{groups.length} return group{groups.length !== 1 ? 's' : ''}</p>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4">
        <PaginatedTable
  columns={columns} data={groups} loading={loading} emptyMessage="No returned groups."
  searchPlaceholder="Search group / BU / partner / status..."
  filters={[{ key: 'status', label: 'All statuses', accessor: (r) => r.status }]}
        />
      </div>
    </div>
  );
}
