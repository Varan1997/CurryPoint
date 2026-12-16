import { useEffect, useState } from 'react';
import { scheduleAPI, buAPI } from '../../services/api';
import Table from '../../components/ui/Table';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import Input, { Select } from '../../components/ui/Input';
import Badge from '../../components/ui/Badge';
import { Plus, Send, Clock, AlertCircle, CheckCircle, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { format, isToday, isTomorrow, parseISO } from 'date-fns';

// Timezone conversion utilities
const toIST = (utcDateStr) => {
  if (!utcDateStr) return null;
  const date = new Date(utcDateStr);
  const istFormatter = new Intl.DateTimeFormat('en-IN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: 'Asia/Kolkata'
  });
  const parts = istFormatter.formatToParts(date);
  const result = {};
  parts.forEach(({ type, value }) => { result[type] = value; });
  return `${result.hour}:${result.minute}`;
};

const toUTC = (istTime24hr, dateStr) => {
  // Input: "23:30" (time in IST) + "2026-12-15" (date in IST)
  // Create ISO string with IST offset (+05:30)
  const isoWithOffset = `${dateStr}T${istTime24hr}:00+05:30`;
  // Convert to Date and get ISO UTC string
  const date = new Date(isoWithOffset);
  return date.toISOString();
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
      setBUs(br.data.data.filter((b) => b.isEnabled) || []);
    } catch (err) {
      toast.error('Failed to load schedules');
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  // Set default date to today when modal opens
  useEffect(() => {
    if (modal && !form.date) {
      const today = new Date().toISOString().split('T')[0];
      setForm(prev => ({ ...prev, date: today }));
    }
  }, [modal, form.date]);

  const handleCreate = async () => {
    if (!form.date || !form.startTime || !form.closeTime || !form.operationTime || !form.businessUnit) {
      toast.error('Please fill all fields');
      return;
    }
    
    setSaving(true);
    try {
      // Convert IST times to UTC for storage
      const payload = {
        date: form.date,
        startTime: toUTC(form.startTime, form.date),
        closeTime: toUTC(form.closeTime, form.date),
        operationTime: toUTC(form.operationTime, form.date),
        businessUnit: form.businessUnit,
      };
      
      await scheduleAPI.create(payload);
      toast.success('✓ Schedule created successfully');
      setModal(false);
      setForm({ date: '', startTime: '', closeTime: '', operationTime: '', businessUnit: '' });
      load();
    } catch (err) { 
      toast.error(err.response?.data?.message || 'Failed to create schedule'); 
    }
    setSaving(false);
  };

  const handlePublish = async (s) => {
    try {
      await scheduleAPI.publish(s._id);
      toast.success('🟢 Schedule OPENED - Orders now being accepted');
      load();
    } catch (err) { 
      toast.error(err.response?.data?.message || 'Failed to publish'); 
    }
  };

  const handleClose = async (s) => {
    if (!window.confirm('Close this schedule now? Booking will stop and all booked orders will be divided among delivery partners.')) return;
    try {
      const res = await scheduleAPI.close(s._id);
      const groups = res.data?.data?.grouping?.groupsCreated || 0;
      toast.success(`🔴 Schedule CLOSED - ${groups} delivery group(s) created`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to close');
    }
  };

  const handleEditOpen = (schedule) => {
    setEditingSchedule(schedule);
    const start = toIST(schedule.startTime);
    const close = toIST(schedule.closeTime);
    const op = toIST(schedule.operationTime);
    setForm({
      startTime: `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`,
      closeTime: `${String(close.getHours()).padStart(2, '0')}:${String(close.getMinutes()).padStart(2, '0')}`,
      operationTime: `${String(op.getHours()).padStart(2, '0')}:${String(op.getMinutes()).padStart(2, '0')}`,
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
      const payload = {
        startTime: toUTC(form.startTime, form.date),
        closeTime: toUTC(form.closeTime, form.date),
        operationTime: toUTC(form.operationTime, form.date),
      };
      await scheduleAPI.update(editingSchedule._id, payload);
      toast.success('✓ Schedule times updated successfully');
      setEditModal(false);
      setEditingSchedule(null);
      setForm({ date: '', startTime: '', closeTime: '', operationTime: '', businessUnit: '' });
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update schedule');
    }
    setSaving(false);
  };

  const getDateLabel = (dateStr) => {
    const date = parseISO(dateStr);
    if (isToday(date)) return '📅 Today';
    if (isTomorrow(date)) return '📅 Tomorrow';
    return format(date, 'MMM dd, yyyy');
  };

  const filteredSchedules = filterBU 
    ? schedules.filter(s => s.businessUnit?._id === filterBU)
    : schedules;

  const activeSchedules = filteredSchedules.filter(s => s.status === 'open');
  const draftSchedules = filteredSchedules.filter(s => s.status === 'draft');

  const columns = [
    { 
      key: 'date', 
      label: 'Date', 
      render: (r) => <span className="font-semibold">{getDateLabel(r.date)}</span> 
    },
    { 
      key: 'bu', 
      label: 'Business Unit', 
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.businessUnit?.name || '—'}</p>
          <p className="text-xs text-slate-500">ID: {r.businessUnit?._id?.slice(-6) || '—'}</p>
        </div>
      )
    },
    { 
      key: 'times', 
      label: 'Booking Window', 
      render: (r) => (
        <div className="space-y-1">
          <p className="text-sm"><strong>Opens:</strong> {format(parseISO(r.startTime), 'hh:mm a')}</p>
          <p className="text-sm"><strong>Closes:</strong> {format(parseISO(r.closeTime), 'hh:mm a')}</p>
        </div>
      )
    },
    { 
      key: 'op', 
      label: 'Operation Time', 
      render: (r) => (
        <div className="text-sm text-slate-600">
          <Clock size={14} className="inline mr-1 text-blue-500" />
          {format(parseISO(r.operationTime), 'hh:mm a')}
        </div>
      )
    },
    { 
      key: 'status', 
      label: 'Status', 
      render: (r) => {
        const statusConfig = {
          'draft': { bg: 'bg-gray-100', text: 'text-gray-800', icon: '⚪', label: 'Draft' },
          'open': { bg: 'bg-green-100', text: 'text-green-800', icon: '🟢', label: 'OPEN' },
          'closed': { bg: 'bg-red-100', text: 'text-red-800', icon: '🔴', label: 'Closed' },
        };
        const config = statusConfig[r.status] || statusConfig.draft;
        return (
          <Badge className={`${config.bg} ${config.text} font-semibold`}>
            {config.icon} {config.label}
          </Badge>
        );
      }
    },
    { 
      key: 'actions', 
      label: 'Actions', 
      render: (r) => (
        <div className="flex gap-2">
          {r.status === 'draft' && (
            <>
              <Button 
                size="sm" 
                onClick={() => handleEditOpen(r)}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                ✏️ Edit
              </Button>
              <Button 
                size="sm" 
                onClick={() => handlePublish(r)}
                className="bg-green-600 hover:bg-green-700 text-white"
              >
                <Send size={14} className="mr-1" /> Open
              </Button>
            </>
          )}
          {r.status === 'open' && (
            <Button 
              size="sm" 
              onClick={() => handleClose(r)}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              <X size={14} className="mr-1" /> Close
            </Button>
          )}
          {r.status === 'closed' && (
            <span className="text-xs text-slate-500 italic">Ended</span>
          )}
        </div>
      )
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 mb-1">Booking Schedules</h2>
          <p className="text-sm text-slate-500">Set when customers can place orders</p>
        </div>
        <Button onClick={() => setModal(true)} className="bg-blue-600 hover:bg-blue-700 text-white">
          <Plus size={16} className="mr-1" /> New Schedule
        </Button>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-green-700 text-xs font-semibold uppercase tracking-wide">🟢 Open Now</p>
              <p className="text-3xl font-bold text-green-900 mt-1">{activeSchedules.length}</p>
            </div>
            <CheckCircle className="text-green-500" size={40} />
          </div>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-amber-700 text-xs font-semibold uppercase tracking-wide">⚪ Draft</p>
              <p className="text-3xl font-bold text-amber-900 mt-1">{draftSchedules.length}</p>
            </div>
            <AlertCircle className="text-amber-500" size={40} />
          </div>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-blue-700 text-xs font-semibold uppercase tracking-wide">📅 Total</p>
              <p className="text-3xl font-bold text-blue-900 mt-1">{schedules.length}</p>
            </div>
            <Clock className="text-blue-500" size={40} />
          </div>
        </div>
      </div>

      {/* Filter */}
      {bus.length > 1 && (
        <div className="flex gap-3">
          <Select
            value={filterBU}
            onChange={(e) => setFilterBU(e.target.value)}
            className="w-80"
            options={[
              { value: '', label: '📋 All Business Units' },
              ...bus.map(b => ({ value: b._id, label: `🏪 ${b.name}` }))
            ]}
          />
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm text-slate-600 font-medium">
            {filteredSchedules.length} schedule{filteredSchedules.length !== 1 ? 's' : ''} 
            {filterBU && ' (filtered)'}
          </p>
        </div>
        <Table columns={columns} data={filteredSchedules} loading={loading} />
      </div>

      {/* Info Box */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="font-semibold text-blue-900 mb-2 flex items-center gap-2">
          <span>📌</span> How to Manage Booking Times
        </h4>
        <ul className="text-sm text-blue-800 space-y-2">
          <li>✓ <strong>Create Schedule:</strong> Set date, opening/closing times for a business unit</li>
          <li>✓ <strong>Edit Times (Draft Only):</strong> Click "Edit" to change times before opening</li>
          <li>✓ <strong>Publish to Open:</strong> Click "Open" to start accepting customer orders</li>
          <li>✓ <strong>Close Orders:</strong> Click "Close" to stop accepting new orders (existing orders continue)</li>
          <li>✓ <strong>Operation Time:</strong> When to send availability notification (usually 1 hour before opening)</li>
          <li className="text-blue-700 italic">Customers can ONLY order during times when schedule status is "OPEN"</li>
        </ul>
      </div>

      {/* Create Modal */}
      <Modal isOpen={modal} onClose={() => setModal(false)} title="📅 Create Booking Schedule">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-2">
              Business Unit <span className="text-red-500">*</span>
            </label>
            <Select
              value={form.businessUnit}
              onChange={(e) => setForm({ ...form, businessUnit: e.target.value })}
              options={[
                { value: '', label: '-- Select Business Unit --' }, 
                ...bus.map((b) => ({ value: b._id, label: `🏪 ${b.name}` }))
              ]}
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-2">
              Date <span className="text-red-500">*</span>
            </label>
            <Input 
              type="date" 
              value={form.date} 
              onChange={(e) => setForm({ ...form, date: e.target.value })} 
            />
            <p className="text-xs text-slate-500 mt-1">When this booking window is applicable</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-slate-900 mb-2">
                Opens at <span className="text-red-500">*</span>
              </label>
              <Input 
                type="time" 
                value={form.startTime} 
                onChange={(e) => setForm({ ...form, startTime: e.target.value })} 
                placeholder="10:00"
              />
              <p className="text-xs text-slate-500 mt-1">When customers can start ordering</p>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-900 mb-2">
                Closes at <span className="text-red-500">*</span>
              </label>
              <Input 
                type="time" 
                value={form.closeTime} 
                onChange={(e) => setForm({ ...form, closeTime: e.target.value })} 
                placeholder="22:00"
              />
              <p className="text-xs text-slate-500 mt-1">When customers stop ordering</p>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-2">
              Operation Time <span className="text-red-500">*</span>
            </label>
            <Input 
              type="time" 
              value={form.operationTime} 
              onChange={(e) => setForm({ ...form, operationTime: e.target.value })} 
              placeholder="09:00"
            />
            <p className="text-xs text-slate-500 mt-1">👉 When to notify customers (usually 1 hour before opening)</p>
          </div>

          <div className="bg-green-50 border border-green-200 rounded-lg p-3">
            <p className="text-sm text-green-800">
              <strong>💡 Tip:</strong> Once you create this schedule, you can click <strong>"Open"</strong> to start accepting orders, or <strong>"Close"</strong> to stop.
            </p>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
            <p className="text-xs text-amber-800">
              <strong>Note:</strong> Once a schedule is opened, timing details cannot be changed. Create a new schedule if you need different times.
            </p>
          </div>

          <div className="flex gap-3 pt-4">
            <Button 
              onClick={handleCreate} 
              disabled={saving}
              className="flex-1 bg-green-600 hover:bg-green-700 text-white"
            >
              {saving ? '⏳ Creating…' : '✓ Create Schedule'}
            </Button>
            <Button 
              variant="secondary" 
              onClick={() => setModal(false)} 
              className="flex-1"
            >
              Cancel
            </Button>
          </div>
        </div>
      </Modal>

      {/* Edit Modal */}
      <Modal isOpen={editModal} onClose={() => setEditModal(false)} title="⏱️ Edit Booking Times">
        <div className="space-y-4">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
            <p className="text-sm text-blue-800">
              <strong>📌 Note:</strong> You can only edit times on DRAFT schedules. Once opened, times are locked.
            </p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-2">
              Business Unit
            </label>
            <p className="text-slate-700 font-medium">{editingSchedule?.businessUnit?.name || '—'}</p>
            <p className="text-xs text-slate-500 mt-1">Cannot be changed</p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-2">
              Date
            </label>
            <p className="text-slate-700 font-medium">{editingSchedule?.date || '—'}</p>
            <p className="text-xs text-slate-500 mt-1">Cannot be changed</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-slate-900 mb-2">
                Opens at <span className="text-red-500">*</span>
              </label>
              <Input 
                type="time" 
                value={form.startTime} 
                onChange={(e) => setForm({ ...form, startTime: e.target.value })} 
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-900 mb-2">
                Closes at <span className="text-red-500">*</span>
              </label>
              <Input 
                type="time" 
                value={form.closeTime} 
                onChange={(e) => setForm({ ...form, closeTime: e.target.value })} 
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-2">
              Operation Time <span className="text-red-500">*</span>
            </label>
            <Input 
              type="time" 
              value={form.operationTime} 
              onChange={(e) => setForm({ ...form, operationTime: e.target.value })} 
            />
            <p className="text-xs text-slate-500 mt-1">When to notify customers availability</p>
          </div>

          <div className="flex gap-3 pt-4">
            <Button 
              onClick={handleEditSave} 
              disabled={saving}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
            >
              {saving ? '⏳ Saving…' : '✓ Save Changes'}
            </Button>
            <Button 
              variant="secondary" 
              onClick={() => setEditModal(false)} 
              className="flex-1"
            >
              Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
