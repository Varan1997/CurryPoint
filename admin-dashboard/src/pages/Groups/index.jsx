import { useEffect, useState } from 'react';
import { groupAPI } from '../../services/api';
import Table from '../../components/ui/Table';
import PaginatedTable from '../../components/ui/PaginatedTable';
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
        <PaginatedTable
  columns={columns} data={groups} loading={loading}
  searchPlaceholder="Search group / BU / food point / partner..."
  filters={[{ key: 'status', label: 'All statuses', accessor: (r) => r.status }]}
        />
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
              <div className="bg-white border border-slate-100 rounded-xl overflow-auto max-h-[420px]">
                {orders.length === 0 ? <p className="text-sm text-slate-400 p-3">No orders found.</p> : (
                  <table className="w-full text-sm min-w-[760px]">
                    <thead className="bg-slate-50 text-slate-500 sticky top-0">
                      <tr>
                        <th className="text-left font-semibold px-3 py-2">Order</th>
                        <th className="text-left font-semibold px-3 py-2">Customer</th>
                        <th className="text-left font-semibold px-3 py-2">Address</th>
                        <th className="text-left font-semibold px-3 py-2">Items</th>
                        <th className="text-left font-semibold px-3 py-2">Qty</th>
                        <th className="text-left font-semibold px-3 py-2">Amount</th>
                        <th className="text-left font-semibold px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map((o) => {
                        const items = o.items || [];
                        return (
                          <tr key={o._id} className="border-t border-slate-100 align-top">
                            <td className="px-3 py-2 font-mono text-xs text-slate-500">#{String(o._id).slice(-6).toUpperCase()}</td>
                            <td className="px-3 py-2">
                              <p className="font-medium text-slate-800">{o.customerId?.name || 'Customer'}</p>
                              <p className="text-xs text-slate-500">{o.customerId?.mobile || ''}</p>
                            </td>
                            <td className="px-3 py-2 text-slate-600 max-w-[220px]">{o.deliveryLocation?.addressLabel || '-'}</td>
                            <td className="px-3 py-2">
                              <div className="space-y-1">
                                {items.length === 0 ? <span className="text-slate-400">-</span> : items.map((it, idx) => (
                                  <div key={it._id || idx} className="text-slate-700">{it.name || it.menuItem?.name || 'Item'}</div>
                                ))}
                              </div>
                            </td>
                            <td className="px-3 py-2">
                              <div className="space-y-1">
                                {items.length === 0 ? <span className="text-slate-400">-</span> : items.map((it, idx) => (
                                  <div key={it._id || idx} className="font-medium text-slate-900">{it.quantity ?? 0}</div>
                                ))}
                              </div>
                            </td>
                            <td className="px-3 py-2 font-semibold text-slate-800">Rs. {o.totalAmount ?? 0}</td>
                            <td className="px-3 py-2"><Badge color={statusColor(o.status)}>{String(o.status || '').replace(/_/g, ' ')}</Badge></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
            </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
