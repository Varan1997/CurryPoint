import { useEffect, useState } from 'react';
import { scheduleAPI, buAPI } from '../../services/api';
import Table from '../../components/ui/Table';
import PaginatedTable from '../../components/ui/PaginatedTable';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import Input, { Select } from '../../components/ui/Input';
import Badge from '../../components/ui/Badge';
import { Plus, Clock, AlertCircle, CheckCircle, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { format, isToday, isTomorrow, parseISO } from 'date-fns';

// IST helpers (admin enters local IST times)
const toISTTime = (utcDateStr) => {
  if (!utcDateStr) return '';
  const parts = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Kolkata',
  }).formatToParts(new Date(utcDateStr));
  const get = (t) => parts.find((p) => p.type === t)?.value || '00';
  return `${get('hour')}:${get('minute')}`;
};

const toUTC = (istTime24hr, dateStr) => {
  // "HH:mm" in IST + "YYYY-MM-DD" -> UTC ISO string
  const isoWithOffset = `${dateStr}T${istTime24hr}:00+05:30`;
  return new Date(isoWithOffset).toISOString();
};

const getDateLabel = (dateStr) => {
  const date = parseISO(dateStr);
  if (isToday(date)) return 'Today';
  if (isTomorrow(date)) return 'Tomorrow';
  return format(date, 'MMM dd, yyyy');
};

const statusConfig = {
  draft: { bg: 'bg-amber-100', text: 'text-amber-800', label: 'DRAFT' },
  published: { bg: 'bg-blue-100', text: 'text-blue-800', label: 'DRAFT' },
  open: { bg: 'bg-green-100', text: 'text-green-800', label: 'OPEN' },
  closed: { bg: 'bg-red-100', text: 'text-red-800', label: 'CLOSED' },
};

export default function Schedules() {
  const [schedules, setSchedules] = useState([]);
  const [bus, setBUs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [editModal, setEditModal] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ date: '', startTime: '', closeTime: '', operationTime: '', businessUnit: '' });
  const [filterBU, setFilterBU] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [sr, br] = await Promise.all([scheduleAPI.list(), buAPI.list()]);
      setSchedules(sr.data.data || []);
      setBUs((br.data.data || []).filter((b) => b.isEnabled));
    } catch (err) {
      toast.error('Failed to load schedules');
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (modal && !form.date) {
      const today = new Date().toISOString().split('T')[0];
      setForm((prev) => ({ ...prev, date: today }));
    }
  }, [modal]);

  const resetForm = () => setForm({ date: '', startTime: '', closeTime: '', operationTime: '', businessUnit: '' });

  const handleCreate = async () => {
    if (!form.date || !form.startTime || !form.closeTime || !form.operationTime || !form.businessUnit) {
      toast.error('Please fill all fields');
      return;
    }
    setSaving(true);
    try {
      await scheduleAPI.create({
        date: form.date,
        startTime: toUTC(form.startTime, form.date),
        closeTime: toUTC(form.closeTime, form.date),
        operationTime: toUTC(form.operationTime, form.date),
        businessUnit: form.businessUnit,
      });
      toast.success('Schedule created as DRAFT. It will open/close automatically by time.');
      setModal(false);
      resetForm();
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create schedule');
    }
    setSaving(false);
  };

  const handleClose = async (s) => {
    if (!window.confirm('Close this schedule now? Booking will stop and booked orders will be grouped for delivery.')) return;
    try {
      const res = await scheduleAPI.close(s._id);
      const groups = res.data?.data?.grouping?.groupsCreated || 0;
      toast.success(`Schedule closed. ${groups} delivery group(s) created.`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to close');
    }
  };

  const handleEditOpen = (schedule) => {
    setEditingSchedule(schedule);
    setForm({
      startTime: toISTTime(schedule.startTime),
      closeTime: toISTTime(schedule.closeTime),
      operationTime: toISTTime(schedule.operationTime),
      date: schedule.date,
      businessUnit: schedule.businessUnit?._id || '',
    });
    setEditModal(true);
  };

  const handleEditSave = async () => {
    if (!form.startTime || !form.closeTime || !form.operationTime) {
      toast.error('Please fill all time fields');
      return;
    }
    setSaving(true);
    try {
      await scheduleAPI.update(editingSchedule._id, {
        startTime: toUTC(form.startTime, form.date),
        closeTime: toUTC(form.closeTime, form.date),
        operationTime: toUTC(form.operationTime, form.date),
      });
      toast.success('Schedule updated');
      setEditModal(false);
      setEditingSchedule(null);
      resetForm();
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update schedule');
    }
    setSaving(false);
  };

  const filteredSchedules = filterBU
    ? schedules.filter((s) => s.businessUnit?._id === filterBU)
    : schedules;

  const openCount = filteredSchedules.filter((s) => s.status === 'open').length;
  const draftCount = filteredSchedules.filter((s) => s.status === 'draft' || s.status === 'published').length;
  const closedCount = filteredSchedules.filter((s) => s.status === 'closed').length;

  const columns = [
    {
      key: 'date',
      label: 'Date',
      render: (r) => <span className="font-semibold">{getDateLabel(r.date)}</span>,
    },
    {
      key: 'bu',
      label: 'Business Unit',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.businessUnit?.name || '-'}</p>
        </div>
      ),
    },
    {
      key: 'times',
      label: 'Booking Window (IST)',
      render: (r) => (
        <div className="space-y-1 text-sm">
          <p><span className="font-semibold">Opens:</span> {format(parseISO(r.startTime), 'hh:mm a')}</p>
          <p><span className="font-semibold">Closes:</span> {format(parseISO(r.closeTime), 'hh:mm a')}</p>
        </div>
      ),
    },
    {
      key: 'op',
      label: 'Operation',
      render: (r) => (
        <div className="text-sm text-slate-600 flex items-center gap-1">
          <Clock size={14} className="text-blue-500" />
          {format(parseISO(r.operationTime), 'hh:mm a')}
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => {
        const cfg = statusConfig[r.status] || statusConfig.draft;
        return <Badge className={`${cfg.bg} ${cfg.text} font-semibold`}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => {
        const now = new Date();
        const canEdit = (r.status === 'draft' || r.status === 'published') && new Date(r.startTime) > now;
        return (
          <div className="flex items-center gap-2">
            {canEdit && (
              <Button size="sm" onClick={() => handleEditOpen(r)} className="bg-blue-600 hover:bg-blue-700 text-white">
                Edit
              </Button>
            )}
            {r.status === 'open' && (
              <Button size="sm" onClick={() => handleClose(r)} className="bg-red-600 hover:bg-red-700 text-white">
                <X size={14} className="mr-1" /> Close now
              </Button>
            )}
            {(r.status === 'draft' || r.status === 'published') && !canEdit && (
              <span className="text-xs text-slate-500">Waiting for open time</span>
            )}
            {r.status === 'closed' && <span className="text-xs text-slate-500">Ended</span>}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-1">Booking Schedules</h2>
          <p className="text-sm text-slate-500">Create as draft. Opens/closes automatically by time.</p>
        </div>
        <Button onClick={() => { resetForm(); setModal(true); }} className="bg-blue-600 hover:bg-blue-700 text-white">
          <Plus size={16} className="mr-1" /> New Schedule
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-center justify-between">
          <div>
            <p className="text-green-700 text-xs font-semibold uppercase tracking-wide">Open now</p>
            <p className="text-3xl font-bold text-green-900 mt-1">{openCount}</p>
          </div>
          <CheckCircle className="text-green-500" size={36} />
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-center justify-between">
          <div>
            <p className="text-amber-700 text-xs font-semibold uppercase tracking-wide">Draft (upcoming)</p>
            <p className="text-3xl font-bold text-amber-900 mt-1">{draftCount}</p>
          </div>
          <AlertCircle className="text-amber-500" size={36} />
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex items-center justify-between">
          <div>
            <p className="text-slate-700 text-xs font-semibold uppercase tracking-wide">Closed</p>
            <p className="text-3xl font-bold text-slate-900 mt-1">{closedCount}</p>
          </div>
          <Clock className="text-slate-500" size={36} />
        </div>
      </div>

      {bus.length > 1 && (
        <Select
          value={filterBU}
          onChange={(e) => setFilterBU(e.target.value)}
          className="w-80"
          options={[
            { value: '', label: 'All Business Units' },
            ...bus.map((b) => ({ value: b._id, label: b.name })),
          ]}
        />
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4">
        <div className="mb-3">
          <p className="text-sm text-slate-600 font-medium">
            {filteredSchedules.length} schedule{filteredSchedules.length !== 1 ? 's' : ''}{filterBU ? ' (filtered)' : ''}
          </p>
        </div>
        <PaginatedTable
  columns={columns} data={filteredSchedules} loading={loading}
  searchPlaceholder="Search schedule / BU / status..."
        />
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="font-semibold text-blue-900 mb-2">How it works</h4>
        <ul className="text-sm text-blue-800 space-y-1 list-disc pl-5">
          <li><strong>Create</strong> a schedule — it is saved as <strong>DRAFT</strong>.</li>
          <li>When current time reaches <strong>start time</strong>, status becomes <strong>OPEN</strong> automatically.</li>
          <li>When current time reaches <strong>close time</strong>, status becomes <strong>CLOSED</strong> automatically (and orders are grouped for delivery).</li>
          <li>You can edit times only while the schedule is still DRAFT and before it opens.</li>
        </ul>
      </div>

      <Modal isOpen={modal} onClose={() => setModal(false)} title="Create Booking Schedule">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-2">Business Unit <span className="text-red-500">*</span></label>
            <Select
              value={form.businessUnit}
              onChange={(e) => setForm({ ...form, businessUnit: e.target.value })}
              options={[{ value: '', label: '-- Select Business Unit --' }, ...bus.map((b) => ({ value: b._id, label: b.name }))]}
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-2">Date <span className="text-red-500">*</span></label>
            <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-slate-900 mb-2">Opens at (IST) <span className="text-red-500">*</span></label>
              <Input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-900 mb-2">Closes at (IST) <span className="text-red-500">*</span></label>
              <Input type="time" value={form.closeTime} onChange={(e) => setForm({ ...form, closeTime: e.target.value })} />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-2">Operation / notify time (IST) <span className="text-red-500">*</span></label>
            <Input type="time" value={form.operationTime} onChange={(e) => setForm({ ...form, operationTime: e.target.value })} />
            <p className="text-xs text-slate-500 mt-1">When availability notifications go to partners (usually 1 hour before opening).</p>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800">
            This schedule will be created as <strong>DRAFT</strong>. It will automatically become <strong>OPEN</strong> at start time and <strong>CLOSED</strong> at close time.
          </div>

          <div className="flex gap-3 pt-2">
            <Button onClick={handleCreate} disabled={saving} className="flex-1 bg-green-600 hover:bg-green-700 text-white">
              {saving ? 'Creating...' : 'Create Draft Schedule'}
            </Button>
            <Button variant="secondary" onClick={() => setModal(false)} className="flex-1">Cancel</Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={editModal} onClose={() => setEditModal(false)} title="Edit Schedule Times">
        <div className="space-y-4">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-800">
            You can edit only while the schedule is still DRAFT and before it opens.
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-1">Business Unit</label>
            <p className="text-slate-700">{editingSchedule?.businessUnit?.name || '-'}</p>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-1">Date</label>
            <p className="text-slate-700">{editingSchedule?.date || '-'}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-slate-900 mb-2">Opens at (IST) <span className="text-red-500">*</span></label>
              <Input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-900 mb-2">Closes at (IST) <span className="text-red-500">*</span></label>
              <Input type="time" value={form.closeTime} onChange={(e) => setForm({ ...form, closeTime: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-2">Operation / notify time (IST) <span className="text-red-500">*</span></label>
            <Input type="time" value={form.operationTime} onChange={(e) => setForm({ ...form, operationTime: e.target.value })} />
          </div>
          <div className="flex gap-3 pt-2">
            <Button onClick={handleEditSave} disabled={saving} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white">
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
            <Button variant="secondary" onClick={() => setEditModal(false)} className="flex-1">Cancel</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
