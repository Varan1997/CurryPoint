import { useEffect, useState } from 'react';
import { groupAPI } from '../../services/api';
import Table from '../../components/ui/Table';
import Badge, { statusColor } from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

const fmt = (v) => {
  if (!v) return '-';
  try { return format(new Date(v), 'dd MMM, hh:mm a'); } catch { return '-'; }
};

export default function Groups() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try { const r = await groupAPI.listAll({}); setGroups(r.data.data || []); } catch {}
      setLoading(false);
    };
    load();
  }, []);

  const openGroup = async (group) => {
    setSelected(group);
    setDetail(null);
    setDetailLoading(true);
    try {
      const r = await groupAPI.get(group._id);
      setDetail(r.data.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load group details');
    }
    setDetailLoading(false);
  };

  const close = () => { setSelected(null); setDetail(null); };

  const columns = [
    { key: '_id',       label: 'Group ID',      render: (r) => <span className="font-mono text-xs">{String(r._id).slice(-8).toUpperCase()}</span> },
    { key: 'bu',        label: 'Business Unit',  render: (r) => r.businessUnit?.name || '-' },
    { key: 'count',     label: 'Orders',         render: (r) => r.orderCount },
    { key: 'foodPoint', label: 'Food Point',     render: (r) => r.foodPoint?.name || '-' },
    { key: 'claimed',   label: 'Claimed By',     render: (r) => r.claimedBy?.name || '-' },
    { key: 'status',    label: 'Status',         render: (r) => <Badge color={statusColor(r.status)}>{String(r.status || '').replace(/_/g, ' ')}</Badge> },
    { key: 'returned',  label: 'Type',           render: (r) => r.isReturnedGroup ? <Badge color="orange">Returned</Badge> : <Badge color="blue">Original</Badge> },
    { key: 'date',      label: 'Created',        render: (r) => fmt(r.createdAt) },
    { key: 'actions',   label: '',               render: (r) => <Button size="sm" variant="secondary" onClick={() => openGroup(r)}>View</Button> },
  ];

  const orders = Array.isArray(detail?.orderIds) ? detail.orderIds : [];

  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-500">{groups.length} group{groups.length !== 1 ? 's' : ''}</p>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4">
        <Table columns={columns} data={groups} loading={loading} />
      </div>

      <Modal isOpen={!!selected} onClose={close} title={selected ? `Group #${String(selected._id).slice(-6).toUpperCase()}` : 'Group'}>
        {detailLoading && <p className="text-sm text-slate-500">Loading group details...</p>}
        {!detailLoading && detail && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><p className="text-slate-400">Business Unit</p><p className="font-medium text-slate-800">{detail.businessUnit?.name || '-'}</p></div>
              <div><p className="text-slate-400">Food Point</p><p className="font-medium text-slate-800">{detail.foodPoint?.name || '-'}</p></div>
              <div><p className="text-slate-400">Partner</p><p className="font-medium text-slate-800">{detail.claimedBy?.name || 'Not claimed'}{detail.claimedBy?.mobile ? ` (${detail.claimedBy.mobile})` : ''}</p></div>
              <div><p className="text-slate-400">Status</p><div className="mt-1"><Badge color={statusColor(detail.status)}>{String(detail.status || '').replace(/_/g, ' ')}</Badge></div></div>
              <div><p className="text-slate-400">Claimed At</p><p className="font-medium text-slate-800">{fmt(detail.claimedAt)}</p></div>
              <div><p className="text-slate-400">Completed At</p><p className="font-medium text-slate-800">{fmt(detail.completedAt)}</p></div>
            </div>

            <div>
              <p className="text-sm font-semibold text-slate-800 mb-2">Orders / items in this group ({orders.length})</p>
              <div className="space-y-3 max-h-[420px] overflow-auto pr-1">
                {orders.length === 0 && <p className="text-sm text-slate-400">No orders found.</p>}
                {orders.map((o) => (
                  <div key={o._id} className="border border-slate-100 rounded-xl p-3 bg-slate-50">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-xs text-slate-500">#{String(o._id).slice(-6).toUpperCase()}</p>
                        <p className="text-sm font-semibold text-slate-800">{o.customerId?.name || 'Customer'}</p>
                        <p className="text-xs text-slate-500">{o.customerId?.mobile || ''}</p>
                        {o.deliveryLocation?.addressLabel ? <p className="text-xs text-slate-500 mt-1">{o.deliveryLocation.addressLabel}</p> : null}
                      </div>
                      <div className="text-right">
                        <Badge color={statusColor(o.status)}>{String(o.status || '').replace(/_/g, ' ')}</Badge>
                        <p className="text-sm font-semibold text-slate-800 mt-2">Rs. {o.totalAmount ?? 0}</p>
                      </div>
                    </div>
                    <div className="mt-3 space-y-1">
                      {(o.items || []).map((it, idx) => (
                        <div key={it._id || idx} className="flex items-center justify-between text-sm">
                          <span className="text-slate-700">{it.name || it.menuItem?.name || 'Item'}</span>
                          <span className="font-medium text-slate-900">{it.quantity ?? 0}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
