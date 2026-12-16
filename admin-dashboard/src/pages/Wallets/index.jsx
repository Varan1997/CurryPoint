import { useEffect, useState } from 'react';
import api from '../../services/api';
import Table from '../../components/ui/Table';

export default function Wallets() {
  const [wallets, setWallets] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const r = await api.get('/wallets');
        setWallets(r.data.data);
      } catch {}
      setLoading(false);
    };
    load();
  }, []);

  const columns = [
    { key: 'partner',  label: 'Partner',  render: (r) => r.partnerId?.name || '—' },
    { key: 'balance',  label: 'Balance',  render: (r) => `₹${r.balance}` },
    { key: 'updated',  label: 'Updated',  render: (r) => new Date(r.updatedAt).toLocaleDateString() },
  ];

  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-500">{wallets.length} wallet{wallets.length !== 1 ? 's' : ''}</p>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4">
        <Table columns={columns} data={wallets} loading={loading} emptyMessage="No wallet data yet." />
      </div>
    </div>
  );
}
