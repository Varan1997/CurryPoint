import { NavLink, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { logoutAdmin } from '../../store/slices/authSlice';
import {
  LayoutDashboard, Building2, MapPin, Utensils, Users, CalendarClock,
  ShoppingBag, Package, RotateCcw, CreditCard, Wallet, Receipt,
  BarChart3, Shield, LogOut, ChevronRight, Layers, UserCheck, Map, BellRing, Bike
} from 'lucide-react';

const NAV = [
  { label: 'Dashboard',       path: '/',               icon: LayoutDashboard },
  { label: 'Business Units',  path: '/business-units', icon: Building2 },
  { label: 'Service Areas',   path: '/service-areas',  icon: Map },
  { label: 'Food Points',     path: '/food-points',    icon: Utensils },
  { label: 'Partners',        path: '/partners',       icon: UserCheck },
  { label: 'Customers',       path: '/customers',      icon: Users },
  { label: 'Notifications',   path: '/notifications',  icon: BellRing },
  { label: 'Daily Menu',      path: '/menu',           icon: Layers },
  { label: 'Schedules',       path: '/schedules',      icon: CalendarClock },
  { label: 'Orders',          path: '/orders',         icon: ShoppingBag },
  { label: 'Delivery Groups', path: '/groups',         icon: Package },
  { label: 'Deliveries',      path: '/deliveries',     icon: Bike },
  { label: 'Returns',         path: '/returns',        icon: RotateCcw },
  { label: 'Payments',        path: '/payments',       icon: CreditCard },
  { label: 'Wallets',         path: '/wallets',        icon: Wallet },
  { label: 'Expenses',        path: '/expenses',       icon: Receipt },
  { label: 'Reports',         path: '/reports',        icon: BarChart3 },
  { label: 'Audit Logs',      path: '/audit-logs',     icon: Shield },
];

export default function Sidebar() {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await dispatch(logoutAdmin());
    navigate('/login');
  };

  return (
    <aside className="w-64 min-h-screen bg-gradient-to-b from-slate-900 to-slate-800 flex flex-col shadow-2xl">
      {/* Logo */}
      <div className="px-6 py-5 border-b border-slate-700">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-orange-500 flex items-center justify-center shadow-lg">
            <Utensils size={18} className="text-white" />
          </div>
          <div>
            <p className="text-white font-bold text-sm leading-tight">Dinner Delivery</p>
            <p className="text-slate-400 text-xs">Admin Dashboard</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-3">
        {NAV.map(({ label, path, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === '/'}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl mb-0.5 text-sm font-medium transition-all duration-150 group
              ${isActive
                ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/20'
                : 'text-slate-400 hover:bg-slate-700 hover:text-white'}`
            }
          >
            <Icon size={17} className="shrink-0" />
            <span className="flex-1">{label}</span>
            <ChevronRight size={14} className="opacity-0 group-hover:opacity-100 transition-opacity" />
          </NavLink>
        ))}
      </nav>

      {/* Logout */}
      <div className="px-3 py-4 border-t border-slate-700">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-slate-400 hover:bg-red-500/10 hover:text-red-400 transition-all text-sm font-medium"
        >
          <LogOut size={17} />
          Logout
        </button>
      </div>
    </aside>
  );
}
