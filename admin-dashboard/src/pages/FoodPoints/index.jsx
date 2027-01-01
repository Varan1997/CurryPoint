import { useEffect, useState } from 'react';
import { foodPointAPI, buAPI } from '../../services/api';
import Table from '../../components/ui/Table';
import PaginatedTable from '../../components/ui/PaginatedTable';
import Badge from '../../components/ui/Badge';
import { Plus, Edit2, Power, MapPin, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';

function Field({ label, required, error, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
          {label}{required && <span className="text-red-400 ml-0.5">*</span>}
        </label>
      )}
      {children}
      {error && (
        <p className="text-xs text-red-500 flex items-center gap-1">
          <AlertCircle size={11} /> {error}
        </p>
      )}
    </div>
  );
}

function AppInput({ value, onChange, placeholder, disabled, error, type = 'text' }) {
  return (
    <input
      type={type}
      value={value}
      onChange={onChange}
      disabled={disabled}
      placeholder={placeholder}
      className={`w-full h-11 px-4 rounded-xl border text-sm font-medium transition-all outline-none
        ${disabled ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
          : error ? 'bg-white border-red-300 focus:border-red-400'
          : value ? 'bg-white border-orange-400 focus:border-orange-500'
          : 'bg-white border-slate-300 hover:border-slate-400 focus:border-orange-400'}`}
    />
  );
}

export default function FoodPoints() {
  const [items,   setItems]   = useState([]);
  const [bus,     setBUs]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal,   setModal]   = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving,  setSaving]  = useState(false);
  const [errors,  setErrors]  = useState({});

  const [form, setForm] = useState({
    name: '', address: '', businessUnit: '', lat: '', lng: '', isEnabled: true,
  });

  const load = async () => {
    setLoading(true);
    try {
      const [fr, br] = await Promise.all([foodPointAPI.list(), buAPI.list()]);
      setItems(fr.data.data);
      setBUs(br.data.data.filter(b => b.isEnabled));
    } catch {}
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const resetForm = () => {
    setForm({ name: '', address: '', businessUnit: '', lat: '', lng: '', isEnabled: true });
    setErrors({});
    setEditing(null);
  };

  const openCreate = () => { resetForm(); setModal(true); };
  const openEdit   = (item) => {
    setForm({
      name: item.name, address: item.address || '',
      businessUnit: item.businessUnit?._id || '',
      lat: item.location?.coordinates?.[1] || '',
      lng: item.location?.coordinates?.[0] || '',
      isEnabled: item.isEnabled,
    });
    setEditing(item);
    setErrors({});
    setModal(true);
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim())      e.name = 'Name is required';
    if (!form.businessUnit)     e.businessUnit = 'Select a Business Unit';
    if (!form.lat)              e.lat = 'Latitude is required';
    if (!form.lng)              e.lng = 'Longitude is required';
    if (form.lat && isNaN(parseFloat(form.lat))) e.lat = 'Enter valid latitude';
    if (form.lng && isNaN(parseFloat(form.lng))) e.lng = 'Enter valid longitude';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) { toast.error('Please fill all required fields'); return; }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        address: form.address.trim(),
        businessUnit: form.businessUnit,
        location: { type: 'Point', coordinates: [parseFloat(form.lng), parseFloat(form.lat)] },
        isEnabled: form.isEnabled,
      };
      if (editing) {
        await foodPointAPI.update(editing._id, payload);
        toast.success('Food Point updated');
      } else {
        await foodPointAPI.create(payload);
        toast.success('Food Point created');
      }
      setModal(false);
      resetForm();
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
    setSaving(false);
  };

  const handleToggle = async (item) => {
    try {
      await foodPointAPI.update(item._id, { isEnabled: !item.isEnabled });
      toast.success(`${item.name} ${item.isEnabled ? 'disabled' : 'enabled'}`);
      load();
    } catch { toast.error('Failed'); }
  };

  const columns = [
    { key: 'name',    label: 'Name' },
    { key: 'bu',      label: 'Business Unit', render: r => r.businessUnit?.name || '—' },
    { key: 'address', label: 'Address',       render: r => r.address || '—' },
    { key: 'coords',  label: 'Coordinates',
      render: r => r.location?.coordinates
        ? <span className="font-mono text-xs text-slate-500">
            {r.location.coordinates[1].toFixed(4)}, {r.location.coordinates[0].toFixed(4)}
          </span>
        : '—'
    },
    { key: 'status',  label: 'Status',
      render: r => <Badge color={r.isEnabled ? 'green' : 'gray'}>{r.isEnabled ? 'Active' : 'Inactive'}</Badge>
    },
    { key: 'actions', label: '',
      render: r => (
        <div className="flex gap-2">
          <button onClick={() => openEdit(r)}
            className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors">
            <Edit2 size={15}/>
          </button>
          <button onClick={() => handleToggle(r)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors
              ${r.isEnabled ? 'bg-red-50 text-red-500 hover:bg-red-100' : 'bg-green-50 text-green-600 hover:bg-green-100'}`}>
            <Power size={13}/> {r.isEnabled ? 'Disable' : 'Enable'}
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-sm text-slate-500">{items.length} food point{items.length !== 1 ? 's' : ''}</p>
        <button onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2.5 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-sm font-semibold transition-all shadow-sm shadow-orange-200">
          <Plus size={16}/> Add Food Point
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <PaginatedTable
  columns={columns} data={items} loading={loading}
  searchPlaceholder="Search food point / BU / address..."
        />
      </div>

      {/* Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => { setModal(false); resetForm(); }}/>
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-800">{editing ? 'Edit Food Point' : 'New Food Point'}</h2>
              <button onClick={() => { setModal(false); resetForm(); }}
                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-400 text-lg">×</button>
            </div>

            <div className="overflow-y-auto px-6 py-5 space-y-4">
              <Field label="Food Point Name" required error={errors.name}>
                <AppInput value={form.name} onChange={e => setForm({...form, name: e.target.value})}
                  placeholder="e.g. KPHB Cloud Kitchen" error={errors.name}/>
              </Field>

              <Field label="Business Unit" required error={errors.businessUnit}>
                <div className="relative">
                  <select value={form.businessUnit}
                    onChange={e => setForm({...form, businessUnit: e.target.value})}
                    className={`w-full h-11 pl-4 pr-9 rounded-xl border text-sm font-medium appearance-none outline-none cursor-pointer transition-all
                      ${errors.businessUnit ? 'border-red-300 bg-red-50'
                        : form.businessUnit ? 'border-orange-400 bg-white'
                        : 'border-slate-300 bg-white hover:border-slate-400'}`}>
                    <option value="">— Select Business Unit —</option>
                    {bus.map(b => <option key={b._id} value={b._id}>{b.name}</option>)}
                  </select>
                  <svg className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M6 9l6 6 6-6"/></svg>
                </div>
              </Field>

              <Field label="Address">
                <AppInput value={form.address} onChange={e => setForm({...form, address: e.target.value})}
                  placeholder="Street address (optional)"/>
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Latitude" required error={errors.lat}>
                  <AppInput value={form.lat} onChange={e => setForm({...form, lat: e.target.value})}
                    placeholder="17.4947" type="number" error={errors.lat}/>
                </Field>
                <Field label="Longitude" required error={errors.lng}>
                  <AppInput value={form.lng} onChange={e => setForm({...form, lng: e.target.value})}
                    placeholder="78.3996" type="number" error={errors.lng}/>
                </Field>
              </div>

              <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 text-xs text-blue-600 flex items-start gap-2">
                <MapPin size={13} className="mt-0.5 shrink-0"/>
                <span>Open Google Maps → right-click your location → copy coordinates</span>
              </div>

              <div className="flex gap-3 pt-2">
                <button onClick={handleSave} disabled={saving}
                  className={`flex-1 h-11 rounded-xl text-sm font-bold transition-all
                    ${!saving ? 'bg-orange-500 hover:bg-orange-600 text-white shadow-sm' : 'bg-slate-100 text-slate-400 cursor-not-allowed'}`}>
                  {saving ? 'Saving…' : editing ? '💾 Update' : '✅ Create Food Point'}
                </button>
                <button onClick={() => { setModal(false); resetForm(); }}
                  className="flex-1 h-11 rounded-xl text-sm font-semibold border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors">
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
