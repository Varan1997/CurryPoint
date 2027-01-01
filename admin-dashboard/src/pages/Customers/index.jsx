import { useEffect, useState } from 'react';
import api from '../../services/api';
import Table from '../../components/ui/Table';
import PaginatedTable from '../../components/ui/PaginatedTable';
import Badge from '../../components/ui/Badge';

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const r = await api.get('/customers');
        setCustomers(r.data.data);
      } catch {}
      setLoading(false);
    };
    load();
  }, []);

  const columns = [
    { key: 'name',      label: 'Name' },
    { key: 'mobile',    label: 'Mobile' },
    { key: 'pinCode',   label: 'PIN Code' },
    { key: 'bu',        label: 'Business Unit',  render: (r) => r.registeredBU?.name || '—' },
    { key: 'eligible',  label: 'Eligible',       render: (r) => <Badge color={r.isEligible ? 'green' : 'red'}>{r.isEligible ? 'Yes' : 'No'}</Badge> },
    { key: 'joined',    label: 'Joined',         render: (r) => new Date(r.createdAt).toLocaleDateString() },
  ];

  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-500">{customers.length} customer{customers.length !== 1 ? 's' : ''} registered</p>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4">
        <PaginatedTable
  columns={columns} data={customers} loading={loading} emptyMessage="No customers yet."
  searchPlaceholder="Search name / mobile / PIN / BU..."
        />
      </div>
    </div>
  );
}
