import { useEffect, useState } from 'react';
import api, { settingsAPI } from '../../services/api';
import Table from '../../components/ui/Table';
import PaginatedTable from '../../components/ui/PaginatedTable';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import toast from 'react-hot-toast';

export default function Wallets() {
  const [wallets, setWallets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rate, setRate] = useState('');
  const [savingRate, setSavingRate] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [wr, sr] = await Promise.all([
        api.get('/wallets'),
        settingsAPI.getPartnerEarning(),
      ]);
      setWallets(wr.data.data || []);
      const amount = sr.data?.data?.partnerEarningPerOrder;
      setRate(amount === 0 || amount ? String(amount) : '');
    } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const saveRate = async () => {
    const amount = Number(rate);
    if (!Number.isFinite(amount) || amount < 0) {
      toast.error('Enter a valid per-delivery rate');
      return;
    }
    setSavingRate(true);
    try {
      const r = await settingsAPI.updatePartnerEarning(amount);
      const saved = r.data?.data?.partnerEarningPerOrder;
      setRate(saved === 0 || saved ? String(saved) : String(amount));
      toast.success('Per-delivery rate updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update rate');
    }
    setSavingRate(false);
  };

  const columns = [
    { key: 'partner',  label: 'Partner',  render: (r) => r.partnerId?.name || '-' },
    { key: 'mobile',   label: 'Mobile',   render: (r) => r.partnerId?.mobile || '-' },
    { key: 'balance',  label: 'Balance',  render: (r) => `Rs. ${Number(r.balance || 0).toLocaleString('en-IN')}` },
    { key: 'updated',  label: 'Updated',  render: (r) => r.updatedAt ? new Date(r.updatedAt).toLocaleDateString() : '-' },
  ];

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-800">Partner earning rate</h2>
            <p className="text-sm text-slate-500 mt-1">Admin sets the per-delivery amount. This rate is used for daily wallet credits.</p>
          </div>
          <div className="flex gap-3 items-end">
            <div className="w-44">
              <Input
                label="Per delivery (Rs.)"
                type="number"
                min="0"
                step="1"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                placeholder="e.g. 7"
              />
            </div>
            <Button onClick={saveRate} disabled={savingRate}>{savingRate ? 'Saving...' : 'Save rate'}</Button>
          </div>
        </div>
      </div>

      <p className="text-sm text-slate-500">{wallets.length} wallet{wallets.length !== 1 ? 's' : ''}</p>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4">
        <PaginatedTable
  columns={columns} data={wallets} loading={loading} emptyMessage="No wallet data yet."
  searchPlaceholder="Search partner / mobile..."
        />
      </div>
    </div>
  );
}
