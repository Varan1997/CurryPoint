import { useEffect, useState } from 'react';
import { groupAPI } from '../../services/api';
import Table from '../../components/ui/Table';
import Badge, { statusColor } from '../../components/ui/Badge';
import { format } from 'date-fns';

export default function Groups() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try { const r = await groupAPI.listAll({}); setGroups(r.data.data); } catch {}
      setLoading(false);
    };
    load();
  }, []);

  const columns = [
    { key: '_id',       label: 'Group ID',      render: (r) => <span className="font-mono text-xs">{r._id.slice(-8).toUpperCase()}</span> },
    { key: 'bu',        label: 'Business Unit',  render: (r) => r.businessUnit?.name || '—' },
    { key: 'count',     label: 'Orders',         render: (r) => r.orderCount },
    { key: 'foodPoint', label: 'Food Point',     render: (r) => r.foodPoint?.name || '—' },
    { key: 'claimed',   label: 'Claimed By',     render: (r) => r.claimedBy?.name || '—' },
    { key: 'status',    label: 'Status',         render: (r) => <Badge color={statusColor(r.status)}>{r.status.replace(/_/g, ' ')}</Badge> },
    { key: 'returned',  label: 'Type',           render: (r) => r.isReturnedGroup ? <Badge color="orange">Returned</Badge> : <Badge color="blue">Original</Badge> },
    { key: 'date',      label: 'Created',        render: (r) => format(new Date(r.createdAt), 'dd MMM, hh:mm a') },
  ];

  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-500">{groups.length} group{groups.length !== 1 ? 's' : ''}</p>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4">
        <Table columns={columns} data={groups} loading={loading} />
      </div>
    </div>
  );
}
