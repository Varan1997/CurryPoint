import { useEffect, useState } from 'react';
import { reportAPI } from '../../services/api';
import Card, { StatCard } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Input, { Select } from '../../components/ui/Input';
import { IndianRupee, TrendingUp, TrendingDown, Package, AlertCircle } from 'lucide-react';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import toast from 'react-hot-toast';

const EXPENSE_CATS = [
  'ingredients','gas','electricity','packaging','labour',
  'partner_payouts','hosting','maps','turn','payment_fees','other'
];
const PIE_COLORS = ['#f97316','#3b82f6','#10b981','#8b5cf6','#ec4899','#06b6d4','#f59e0b','#6366f1','#14b8a6','#f43f5e','#84cc16'];

export default function Reports() {
  const [pl, setPL] = useState(null);
  const [expenses, setExpenses] = useState(null);
  const [deliveries, setDeliveries] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expForm, setExpForm] = useState({ date: '', category: '', description: '', amount: '' });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [plRes, expRes, partnersRes] = await Promise.all([
        reportAPI.profitLoss({}),
        reportAPI.expenses({}),
        reportAPI.partners({}).catch(() => ({ data: { data: [] } })),
      ]);
      setPL(plRes.data.data);
      setExpenses(expRes.data.data);
      const partners = partnersRes?.data?.data || [];
      const totalDeliveries = Array.isArray(partners)
        ? partners.reduce((sum, p) => sum + (p.totalDeliveries || p.deliveries || 0), 0)
        : 0;
      setDeliveries({ totalDeliveries });
    } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleAddExpense = async () => {
    if (!expForm.date || !expForm.category || !expForm.amount) {
      toast.error('Date, category and amount are required'); return;
    }
    setSaving(true);
    try {
      await reportAPI.addExpense({ ...expForm, amount: parseFloat(expForm.amount) });
      toast.success('Expense recorded');
      setExpForm({ date: '', category: '', description: '', amount: '' });
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
    setSaving(false);
  };

  const pieData = expenses?.categories?.map((c, i) => ({
    name: c._id,
    value: c.total,
    color: PIE_COLORS[i % PIE_COLORS.length],
  })) || [];

  return (
    <div className="space-y-6">
      {/* P&L Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard icon={IndianRupee} label="Total Revenue"   value={loading ? '…' : `₹${pl?.totalRevenue ?? 0}`}     color="blue"   />
        <StatCard icon={Package}     label="Total Expenses"  value={loading ? '…' : `₹${pl?.totalExpenses ?? 0}`}    color="red"    />
        <StatCard icon={pl?.isProfit ? TrendingUp : TrendingDown}
                                     label="Net P/L"
                                     value={loading ? '…' : `₹${pl?.profit ?? 0}`}
                                     color={loading ? 'gray' : pl?.isProfit ? 'green' : 'red'} />
        <StatCard icon={IndianRupee} label="Delivery Charges" value={loading ? '…' : `₹${pl?.deliveryCharges ?? 0}`} color="orange" />
        <StatCard icon={Package}     label="Total Deliveries" value={loading ? '…' : deliveries?.totalDeliveries ?? 0} color="purple" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Expense Breakdown Pie */}
        <Card>
          <h3 className="text-sm font-semibold text-slate-700 mb-4">Expense Breakdown</h3>
          {pieData.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">No expense data yet.</p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                  {pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
                <Tooltip formatter={(v) => `₹${v}`} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </Card>

        {/* Add Expense */}
        <Card>
          <h3 className="text-sm font-semibold text-slate-700 mb-4">Record Expense</h3>
          <div className="space-y-3">
            <Input label="Date" type="date" value={expForm.date} onChange={(e) => setExpForm({ ...expForm, date: e.target.value })} />
            <Select
              label="Category"
              value={expForm.category}
              onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}
              options={[{ value: '', label: 'Select category…' }, ...EXPENSE_CATS.map((c) => ({ value: c, label: c }))]}
            />
            <Input label="Description" value={expForm.description} onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} placeholder="Optional" />
            <Input label="Amount (₹)" type="number" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} placeholder="0.00" />
            <Button onClick={handleAddExpense} disabled={saving} className="w-full">{saving ? 'Saving…' : 'Add Expense'}</Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
