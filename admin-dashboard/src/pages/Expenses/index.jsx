import { useEffect, useState } from 'react';
import { reportAPI } from '../../services/api';
import Table from '../../components/ui/Table';
import PaginatedTable from '../../components/ui/PaginatedTable';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import Input, { Select } from '../../components/ui/Input';
import { Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';

const CATS = ['ingredients','gas','electricity','packaging','labour','partner_payouts','hosting','maps','turn','payment_fees','other'];

export default function Expenses() {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ date: '', category: '', description: '', amount: '' });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try { const r = await api.get('/expenses'); setExpenses(r.data.data); } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleSave = async () => {
    if (!form.date || !form.category || !form.amount) { toast.error('Required fields missing'); return; }
    setSaving(true);
    try {
      await reportAPI.addExpense({ ...form, amount: parseFloat(form.amount) });
      toast.success('Expense recorded');
      setModal(false);
      setForm({ date: '', category: '', description: '', amount: '' });
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
    setSaving(false);
  };

  const columns = [
    { key: 'date',        label: 'Date' },
    { key: 'category',    label: 'Category' },
    { key: 'description', label: 'Description' },
    { key: 'amount',      label: 'Amount', render: (r) => `₹${r.amount}` },
    { key: 'enteredBy',   label: 'By',     render: (r) => r.enteredBy || '—' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex justify-between items-center">
        <p className="text-sm text-slate-500">{expenses.length} expense records</p>
        <Button onClick={() => setModal(true)}><Plus size={16} /> Add Expense</Button>
      </div>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4">
        <PaginatedTable
  columns={columns} data={expenses} loading={loading}
  searchPlaceholder="Search description / category / amount..."
  filters={[{ key: 'category', label: 'All categories', accessor: (r) => r.category }]}
        />
      </div>
      <Modal isOpen={modal} onClose={() => setModal(false)} title="Record Expense">
        <div className="space-y-4">
          <Input label="Date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          <Select label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}
            options={[{ value: '', label: 'Select…' }, ...CATS.map((c) => ({ value: c, label: c }))]} />
          <Input label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Optional" />
          <Input label="Amount (₹)" type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          <div className="flex gap-3 pt-2">
            <Button onClick={handleSave} disabled={saving} className="flex-1">{saving ? 'Saving…' : 'Save'}</Button>
            <Button variant="secondary" onClick={() => setModal(false)} className="flex-1">Cancel</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
