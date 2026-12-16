import { useEffect, useState } from 'react';
import { reportAPI, orderAPI, partnerAPI } from '../../services/api';
import { StatCard } from '../../components/ui/Card';
import { ShoppingBag, IndianRupee, Package, Users, TrendingUp, CheckCircle, RotateCcw, AlertCircle } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Legend } from 'recharts';

const MOCK_WEEKLY = [
  { day: 'Mon', orders: 42, revenue: 2184 },
  { day: 'Tue', orders: 58, revenue: 3016 },
  { day: 'Wed', orders: 35, revenue: 1820 },
  { day: 'Thu', orders: 71, revenue: 3692 },
  { day: 'Fri', orders: 89, revenue: 4628 },
  { day: 'Sat', orders: 102, revenue: 5304 },
  { day: 'Sun', orders: 65, revenue: 3380 },
];

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [pl, setPL] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [ordersRes, plRes] = await Promise.all([
          reportAPI.orders({}),
          reportAPI.profitLoss({}),
        ]);
        setStats(ordersRes.data.data);
        setPL(plRes.data.data);
      } catch {}
      setLoading(false);
    };
    load();
  }, []);

  return (
    <div className="space-y-6">
      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={ShoppingBag}   label="Total Orders"     value={loading ? '…' : (stats?.total ?? 0)}     color="orange" />
        <StatCard icon={CheckCircle}   label="Delivered"        value={loading ? '…' : (stats?.delivered ?? 0)} color="green" />
        <StatCard icon={RotateCcw}     label="Returned"         value={loading ? '…' : (stats?.returned ?? 0)}  color="red" />
        <StatCard icon={IndianRupee}   label="Total Revenue"    value={loading ? '…' : `₹${pl?.totalRevenue ?? 0}`} color="blue" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <StatCard icon={TrendingUp}    label="Food Revenue"     value={loading ? '…' : `₹${pl?.foodRevenue ?? 0}`}     color="purple" />
        <StatCard icon={Package}       label="Delivery Charges" value={loading ? '…' : `₹${pl?.deliveryCharges ?? 0}`} color="blue" />
        <StatCard
          icon={pl?.isProfit ? TrendingUp : AlertCircle}
          label="Net Profit / Loss"
          value={loading ? '…' : `₹${pl?.profit ?? 0}`}
          color={pl?.isProfit ? 'green' : 'red'}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">Weekly Orders</h3>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={MOCK_WEEKLY}>
              <defs>
                <linearGradient id="ordersGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f97316" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="day" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Area type="monotone" dataKey="orders" stroke="#f97316" fill="url(#ordersGrad)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">Weekly Revenue (₹)</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={MOCK_WEEKLY}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="day" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v) => `₹${v}`} />
              <Bar dataKey="revenue" fill="#f97316" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
