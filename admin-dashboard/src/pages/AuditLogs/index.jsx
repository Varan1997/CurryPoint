import { useEffect, useState } from 'react';
import api from '../../services/api';
import Table from '../../components/ui/Table';
import PaginatedTable from '../../components/ui/PaginatedTable';
import { format } from 'date-fns';

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try { const r = await api.get('/audit-logs'); setLogs(r.data.data); } catch {}
      setLoading(false);
    };
    load();
  }, []);

  const columns = [
    { key: 'userId',   label: 'User',     render: (r) => <span className="font-mono text-xs">{r.userId?.toString().slice(-8)}</span> },
    { key: 'role',     label: 'Role' },
    { key: 'action',   label: 'Action' },
    { key: 'resource', label: 'Resource' },
    { key: 'ip',       label: 'IP',       render: (r) => r.ipAddress || '—' },
    { key: 'date',     label: 'Time',     render: (r) => format(new Date(r.createdAt), 'dd MMM HH:mm:ss') },
  ];

  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-500">{logs.length} log entries</p>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4">
        <PaginatedTable
  columns={columns} data={logs} loading={loading} emptyMessage="No audit logs."
  searchPlaceholder="Search user / role / action / resource..."
  filters={[{ key: 'role', label: 'All roles', accessor: (r) => r.role }, { key: 'action', label: 'All actions', accessor: (r) => r.action }]}
        />
      </div>
    </div>
  );
}
