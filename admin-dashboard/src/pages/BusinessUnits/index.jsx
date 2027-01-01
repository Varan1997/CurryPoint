import { useEffect, useState } from 'react';
import { buAPI } from '../../services/api';
import Table from '../../components/ui/Table';
import PaginatedTable from '../../components/ui/PaginatedTable';
import Badge from '../../components/ui/Badge';
import { Plus, Edit2, Power, Search, MapPin, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { getAreasForPin, fetchFromIndiaPost } from '../../data/areaSubAreaMap';

/* ─── Field wrapper ───────────────────────────────────────────────────────── */
function Field({ label, required, error, hint, children }) {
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
      {hint && !error && (
        <p className="text-xs text-slate-400">{hint}</p>
      )}
    </div>
  );
}


/* ─── Text Input ──────────────────────────────────────────────────────────── */
function AppInput({ value, onChange, placeholder, disabled, error, type = 'text', maxLength, onKeyDown, autoFocus }) {
  const filled = value && value !== '';
  return (
    <input
      type={type}
      value={value}
      onChange={onChange}
      disabled={disabled}
      maxLength={maxLength}
      placeholder={placeholder}
      onKeyDown={onKeyDown}
      autoFocus={autoFocus}
      className={`
        w-full h-11 px-4 rounded-xl border text-sm font-medium
        transition-all outline-none
        ${disabled
          ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
          : error
            ? 'bg-white border-red-300 focus:border-red-400'
            : filled
              ? 'bg-white border-orange-400 focus:border-orange-500'
              : 'bg-white border-slate-300 hover:border-slate-400 focus:border-orange-400'
        }
      `}
    />
  );
}

/* ═══════════════════════════════════════════════════════════════════════════ */
export default function BusinessUnits() {
  const [items,   setItems]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal,   setModal]   = useState({ open: false, item: null });
  const [saving,  setSaving]  = useState(false);

  const [pincode,         setPincode]         = useState('');
  const [district,        setDistrict]        = useState('');
  const [stateName,       setStateName]       = useState('');
  const [selectedArea,    setSelectedArea]    = useState('');
  const [buName,          setBuName]          = useState('');
  const [description,     setDescription]     = useState('');
  const [pincodeLoading,  setPincodeLoading]  = useState(false);
  const [pinSearchDone,   setPinSearchDone]   = useState(false);
  const [errors,          setErrors]          = useState({});

  const load = async () => {
    setLoading(true);
    try { const r = await buAPI.list(); setItems(r.data.data); } catch {}
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const resetForm = () => {
    setPincode(''); setDistrict(''); setStateName('');
    setSelectedArea('');
    setBuName(''); setDescription('');
    setPinSearchDone(false); setErrors({});
  };

  const openCreate = () => { resetForm(); setModal({ open: true, item: null }); };
  const openEdit   = (item) => {
    resetForm();
    setPincode(item.pincode   || '');
    setDistrict(item.district || '');
    setStateName(item.state   || '');
    setSelectedArea(item.area    || '');
    setBuName(item.name || '');
    setDescription(item.description || '');
    setPinSearchDone(!!item.pincode);
    setModal({ open: true, item });
  };

  const handlePinSearch = async () => {
    if (!/^\d{6}$/.test(pincode)) {
      setErrors(e => ({ ...e, pincode: 'Enter a valid 6-digit PIN code' }));
      return;
    }
    setErrors(e => ({ ...e, pincode: '' }));
    setPincodeLoading(true);
    setSelectedArea('');
    setBuName('');
    setPinSearchDone(false);

    // One PIN → one main area. Use our mapping first; fall back to India Post.
    const local = getAreasForPin(pincode);
    if (local?.areas?.length) {
      const mainArea = local.areas[0];
      setDistrict(local.district); setStateName(local.state);
      setSelectedArea(mainArea);
      setBuName(mainArea);
      setPinSearchDone(true); setPincodeLoading(false);
      toast.success(`Area found: ${mainArea}`);
      return;
    }

    const api = await fetchFromIndiaPost(pincode);
    setPincodeLoading(false);
    if (!api || api.areas.length === 0) {
      setErrors(e => ({ ...e, pincode: 'No area found for this PIN code' }));
      return;
    }
    const mainArea = api.areas.find(a => a && a.trim())?.trim();
    if (!mainArea) {
      setErrors(e => ({ ...e, pincode: 'No area found for this PIN code' }));
      return;
    }
    setDistrict(api.district); setStateName(api.state);
    setSelectedArea(mainArea);
    setBuName(mainArea);
    setPinSearchDone(true);
    toast.success(`Area found: ${mainArea}`);
  };

  const validate = () => {
    const e = {};
    if (!pincode || !pinSearchDone) e.pincode = 'Enter a valid PIN code';
    if (!selectedArea) e.area = 'Area not found for this PIN code';
    if (!buName.trim()) e.buName = 'Business Unit name is required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) { toast.error('Please fill all required fields'); return; }
    setSaving(true);
    try {
      // PIN only: backend detects the real location from PIN → area.
      const payload = {
        name:        buName.trim(),
        description: description.trim() || `${selectedArea}, ${district} — PIN ${pincode}`,
        pincode, area: selectedArea, subArea: '',
        district, state: stateName,
      };
      if (modal.item) {
        await buAPI.update(modal.item._id, payload);
        toast.success('Business Unit updated');
      } else {
        await buAPI.create(payload);
        toast.success('Business Unit created');
      }
      setModal({ open: false, item: null });
      resetForm(); load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Something went wrong');
    }
    setSaving(false);
  };

  const handleToggle = async (item) => {
    try {
      await buAPI.toggle(item._id);
      toast.success(`${item.name} ${item.isEnabled ? 'disabled' : 'enabled'}`);
      load();
    } catch { toast.error('Failed'); }
  };

  const canSubmit = pinSearchDone && selectedArea && buName.trim();

  /* submit button label */
  const submitLabel = () => {
    if (saving)         return 'Saving...';
    if (!pinSearchDone) return 'Enter PIN code';
    if (!selectedArea)  return 'Area not found';
    if (!buName.trim()) return 'Enter a name';
    return modal.item ? 'Update Business Unit' : 'Create Business Unit';
  };

  const columns = [
    { key: 'name',     label: 'Name' },
    { key: 'area',     label: 'Area',     render: r => r.area    || '—' },
    { key: 'district', label: 'District', render: r => r.district|| '—' },
    { key: 'pincode',  label: 'PIN Code',
      render: r => r.pincode
        ? <span className="font-mono text-xs bg-slate-100 px-2 py-1 rounded-lg text-slate-600">{r.pincode}</span>
        : '—'
    },
    { key: 'status', label: 'Status',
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

  /* ══════════════════════════════ RENDER ══════════════════════════════════ */
  return (
    <div className="space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-sm text-slate-500">
          {items.length} business unit{items.length !== 1 ? 's' : ''} configured
        </p>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2.5 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-sm font-semibold shadow-sm shadow-orange-200 transition-all"
        >
          <Plus size={16}/> Add Business Unit
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <PaginatedTable
  columns={columns} data={items} loading={loading}
  searchPlaceholder="Search business unit / pincode / area..."
        />
      </div>

      {/* ══════════ MODAL ══════════ */}
      {modal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => { setModal({ open: false, item: null }); resetForm(); }}/>
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">

            {/* Modal header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-800">
                {modal.item ? 'Edit Business Unit' : 'New Business Unit'}
              </h2>
              <button
                onClick={() => { setModal({ open: false, item: null }); resetForm(); }}
                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-400 transition-colors text-lg font-light"
              >
                ×
              </button>
            </div>

            {/* Progress bar */}
            <div className="px-6 pt-4">
              <div className="flex items-center gap-0">
                {[
                  { label: 'PIN Code', done: pinSearchDone },
                  { label: 'Area',     done: !!selectedArea },
                  { label: 'Name',     done: !!buName.trim() },
                ].map((s, i, arr) => (
                  <div key={i} className="flex items-center flex-1">
                    <div className="flex flex-col items-center gap-1">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all
                        ${s.done ? 'bg-green-500 border-green-500 text-white' : 'bg-white border-slate-200 text-slate-400'}`}>
                        {s.done ? '✓' : i + 1}
                      </div>
                      <span className={`text-xs font-medium whitespace-nowrap ${s.done ? 'text-green-600' : 'text-slate-400'}`}>
                        {s.label}
                      </span>
                    </div>
                    {i < arr.length - 1 && (
                      <div className={`flex-1 h-0.5 mb-4 mx-1 rounded transition-all ${s.done ? 'bg-green-300' : 'bg-slate-100'}`}/>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Form body */}
            <div className="overflow-y-auto flex-1 px-6 pb-6 pt-4 space-y-4">

              {/* PIN Code */}
              <Field label="PIN Code" required error={errors.pincode}>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <MapPin size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/>
                    <input
                      type="text"
                      maxLength={6}
                      value={pincode}
                      autoFocus
                      onChange={e => {
                        const v = e.target.value.replace(/\D/g, '');
                        setPincode(v);
                        setErrors(er => ({ ...er, pincode: '' }));
                        if (v.length < 6) {
                          setPinSearchDone(false);
                          setSelectedArea('');
                          setBuName('');
                        }
                      }}
                      onKeyDown={e => e.key === 'Enter' && handlePinSearch()}
                      placeholder="Enter 6-digit PIN code"
                      className={`w-full h-11 pl-9 pr-4 rounded-xl border text-sm font-mono tracking-widest transition-all outline-none
                        ${errors.pincode
                          ? 'border-red-300 bg-red-50'
                          : pinSearchDone
                            ? 'border-green-400 bg-green-50 text-green-800'
                            : 'border-slate-300 focus:border-orange-400 bg-white'}`}
                    />
                  </div>
                  <button
                    onClick={handlePinSearch}
                    disabled={pincodeLoading || pincode.length !== 6}
                    className="h-11 px-5 bg-orange-500 hover:bg-orange-600 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white rounded-xl text-sm font-bold flex items-center gap-2 transition-all"
                  >
                    {pincodeLoading ? <Loader2 size={15} className="animate-spin"/> : <Search size={15}/>}
                    {pincodeLoading ? 'Searching' : 'Search'}
                  </button>
                </div>

                {/* PIN hints */}
                {!pinSearchDone && (
                  <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                    <span className="text-xs text-slate-400">Quick select:</span>
                    {[['500072','KPHB'], ['500090','Bachupally'], ['500049','Hafeezpet'], ['500050','Miyapur']].map(([pin, label]) => (
                      <button key={pin}
                        onClick={() => setPincode(pin)}
                        className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-orange-100 hover:text-orange-600 text-slate-500 font-medium transition-colors"
                      >
                        {label} ({pin})
                      </button>
                    ))}
                  </div>
                )}

                {pinSearchDone && (
                  <div className="flex items-center gap-1.5 mt-1.5 text-xs text-green-600 font-medium">
                    <CheckCircle2 size={13}/> {selectedArea} · {district}, {stateName}
                  </div>
                )}
              </Field>

              {/* BU Name — area auto-selected from PIN */}
              <Field label="Business Unit Name" required error={errors.buName}>
                <AppInput
                  value={buName}
                  onChange={e => { setBuName(e.target.value); setErrors(er => ({ ...er, buName: '' })); }}
                  placeholder={pinSearchDone ? 'Business unit name' : 'Search PIN code first'}
                  disabled={!pinSearchDone}
                  error={errors.buName}
                />
              </Field>

              {/* Description */}
              <Field label="Description">
                <AppInput
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Optional description"
                  disabled={!buName.trim()}
                />
              </Field>

              {/* Summary */}
              {canSubmit && (
                <div className="bg-gradient-to-br from-orange-50 to-amber-50 border border-orange-100 rounded-xl p-4">
                  <p className="text-xs font-bold text-orange-600 uppercase tracking-wider mb-3">Summary</p>
                  <div className="grid grid-cols-2 gap-y-2 text-xs">
                    <span className="text-slate-400">Name</span>       <span className="font-semibold text-slate-700">{buName}</span>
                    <span className="text-slate-400">Area</span>       <span className="font-semibold text-orange-600">{selectedArea}</span>
                    <span className="text-slate-400">District</span>   <span className="font-semibold text-slate-700">{district}</span>
                    <span className="text-slate-400">PIN Code</span>   <span className="font-mono font-semibold text-slate-700">{pincode}</span>
                  </div>
                </div>
              )}

              {/* Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  onClick={handleSave}
                  disabled={saving || !canSubmit}
                  className={`flex-1 h-11 rounded-xl text-sm font-bold transition-all
                    ${canSubmit && !saving
                      ? 'bg-orange-500 hover:bg-orange-600 text-white shadow-sm shadow-orange-200'
                      : 'bg-slate-100 text-slate-400 cursor-not-allowed'}`}
                >
                  {submitLabel()}
                </button>
                <button
                  onClick={() => { setModal({ open: false, item: null }); resetForm(); }}
                  className="flex-1 h-11 rounded-xl text-sm font-semibold border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
                >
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
