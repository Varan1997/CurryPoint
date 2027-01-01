import { useEffect, useState } from 'react';
import { partnerAPI, buAPI, deliveryAPI } from '../../services/api';
import Table from '../../components/ui/Table';
import PaginatedTable from '../../components/ui/PaginatedTable';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import Input, { Select } from '../../components/ui/Input';
import Badge, { statusColor } from '../../components/ui/Badge';
import { Plus, UserX } from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

const fmt = (v) => {
  if (!v) return '-';
  try { return format(new Date(v), 'dd MMM, hh:mm a'); } catch { return '-'; }
};

export default function Partners() {
  const [partners, setPartners] = useState([]);
  const [bus, setBUs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({
    name: '',
    mobile: '',
    businessUnit: '',
    aadharCardNumber: '',
    drivingLicenseNumber: ''
  });
  const [saving, setSaving] = useState(false);

  const [historyPartner, setHistoryPartner] = useState(null);
  const [deliveries, setDeliveries] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [pr, br] = await Promise.all([partnerAPI.list(), buAPI.list()]);
      setPartners(pr.data.data || []);
      setBUs((br.data.data || []).filter((b) => b.isEnabled));
    } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async () => {
    if (!form.name || !form.mobile || !form.businessUnit) {
      toast.error('Name, mobile, and business unit are required'); return;
    }
    setSaving(true);
    try {
      await partnerAPI.create({ ...form, sendOTP: true });
      toast.success('Partner created! OTP sent to their mobile number');
      setModal(false);
      setForm({ name: '', mobile: '', businessUnit: '', aadharCardNumber: '', drivingLicenseNumber: '' });
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Error creating partner'); }
    setSaving(false);
  };

  const handleDeactivate = async (p) => {
    if (!confirm(`Deactivate ${p.name}? This will revoke all sessions.`)) return;
    try {
      await partnerAPI.deactivate(p._id);
      toast.success('Partner deactivated');
      load();
    } catch { toast.error('Failed'); }
  };

  const openHistory = async (partner) => {
    setHistoryPartner(partner);
    setDeliveries([]);
    setHistoryLoading(true);
    try {
      const r = await deliveryAPI.list({ partnerId: partner._id });
      setDeliveries(r.data.data || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load delivery history');
    }
    setHistoryLoading(false);
  };

  const columns = [
    { key: 'name',   label: 'Name' },
    { key: 'mobile', label: 'Mobile' },
    { key: 'bu',     label: 'Business Unit', render: (r) => r.businessUnit?.name || '-' },
    { key: 'status', label: 'Status', render: (r) => <Badge color={r.isActive ? 'green' : 'red'}>{r.isActive ? 'Active' : 'Inactive'}</Badge> },
    { key: 'joined', label: 'Joined', render: (r) => new Date(r.createdAt).toLocaleDateString() },
    { key: 'actions', label: '',
      render: (r) => (
        <div className="flex gap-2 justify-end">
          <Button size="sm" variant="secondary" onClick={() => openHistory(r)}>Deliveries</Button>
          {r.isActive
            ? <Button size="sm" variant="danger" onClick={() => handleDeactivate(r)}><UserX size={14} /> Deactivate</Button>
            : <Badge color="gray">Deactivated</Badge>}
        </div>
      )
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-sm text-slate-500">{partners.length} partner{partners.length !== 1 ? 's' : ''}</p>
        <Button onClick={() => setModal(true)}><Plus size={16} /> Add Partner</Button>
      </div>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4">
        <PaginatedTable
  columns={columns} data={partners} loading={loading}
  searchPlaceholder="Search name / mobile / Aadhaar / DL..."
  filters={[{ key: 'active', label: 'All statuses', accessor: (r) => r.isActive ? "Active" : "Inactive" }]}
        />
      </div>

      <Modal isOpen={modal} onClose={() => setModal(false)} title="Create Partner Account (2FA Registration)">
        <div className="space-y-4">
          <Input label="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Partner name" />
          <Input label="Mobile Number" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} placeholder="+91XXXXXXXXXX" />
          <Input label="Aadhar Card Number" value={form.aadharCardNumber} onChange={(e) => setForm({ ...form, aadharCardNumber: e.target.value })} placeholder="12-digit Aadhar number (optional)" />
          <Input label="Driving License Number" value={form.drivingLicenseNumber} onChange={(e) => setForm({ ...form, drivingLicenseNumber: e.target.value })} placeholder="License number (optional)" />
          <Select label="Business Unit" value={form.businessUnit} onChange={(e) => setForm({ ...form, businessUnit: e.target.value })} options={[{ value: '', label: 'Select BU...' }, ...bus.map((b) => ({ value: b._id, label: b.name }))]} />
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-900">
            <p className="font-semibold mb-1">2FA Registration Flow:</p>
            <ol className="list-decimal list-inside space-y-1 text-xs">
              <li>Partner receives OTP via SMS</li>
              <li>Partner enters OTP in app to verify registration</li>
              <li>Account becomes active after verification</li>
            </ol>
          </div>
          <div className="flex gap-3 pt-2">
            <Button onClick={handleCreate} disabled={saving} className="flex-1">{saving ? 'Creating...' : 'Create & Send OTP'}</Button>
            <Button variant="secondary" onClick={() => setModal(false)} className="flex-1">Cancel</Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={!!historyPartner} onClose={() => { setHistoryPartner(null); setDeliveries([]); }} title={historyPartner ? `Deliveries - ${historyPartner.name}` : 'Deliveries'}>
        {historyLoading && <p className="text-sm text-slate-500">Loading deliveries...</p>}
        {!historyLoading && (
          <div className="space-y-3">
            <p className="text-sm text-slate-500">{deliveries.length} delivery record{deliveries.length !== 1 ? 's' : ''}</p>
            <div className="space-y-3 max-h-[460px] overflow-auto pr-1">
              {deliveries.length === 0 && <p className="text-sm text-slate-400">No deliveries found for this partner.</p>}
              {deliveries.map((d) => {
                const order = d.orderId || {};
                return (
                  <div key={d._id} className="border border-slate-100 rounded-xl p-3 bg-slate-50">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-xs text-slate-500">Order #{String(order._id || d.orderId || '').slice(-6).toUpperCase()}</p>
                        <p className="text-sm font-semibold text-slate-800">{order.customerId?.name || 'Customer'}</p>
                        <p className="text-xs text-slate-500">{order.customerId?.mobile || ''}</p>
                        <p className="text-xs text-slate-500 mt-1">Group #{String(d.groupId?._id || d.groupId || '').slice(-6).toUpperCase()}</p>
                      </div>
                      <div className="text-right">
                        <Badge color={statusColor(d.status || order.status)}>{String(d.status || order.status || '-').replace(/_/g, ' ')}</Badge>
                        <p className="text-xs text-slate-500 mt-2">{fmt(d.deliveredAt || d.createdAt)}</p>
                      </div>
                    </div>
                    <div className="mt-3 space-y-1">
                      {(order.items || []).length === 0 && <p className="text-xs text-slate-400">Item details unavailable.</p>}
                      {(order.items || []).map((it, idx) => (
                        <div key={it._id || idx} className="flex items-center justify-between text-sm">
                          <span className="text-slate-700">{it.name || it.menuItem?.name || 'Item'}</span>
                          <span className="font-medium text-slate-900">{it.quantity ?? 0}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
