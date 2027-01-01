import { NavLink, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { logoutAdmin } from '../../store/slices/authSlice';
import {
  LayoutDashboard, Building2, MapPin, Utensils, Users, CalendarClock,
  ShoppingBag, Package, RotateCcw, CreditCard, Wallet, Receipt,
  BarChart3, Shield, LogOut, ChevronRight, Layers, UserCheck, Map, BellRing, Bike, X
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

export default function Sidebar({ open = false, onClose }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await dispatch(logoutAdmin());
    onClose?.();
    navigate('/login');
  };

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 w-72 max-w-[85vw] h-[100dvh]
        bg-gradient-to-b from-slate-900 to-slate-800 flex flex-col shadow-2xl
        transform transition-transform duration-200 ease-out overscroll-contain
        lg:static lg:translate-x-0 lg:w-64 lg:h-auto lg:min-h-screen lg:z-auto lg:shadow-xl
        ${open ? 'translate-x-0' : '-translate-x-full'}`}
    >
      {/* Logo */}
      <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-700 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-orange-500 flex items-center justify-center shadow-lg shrink-0">
            <Utensils size={18} className="text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-white font-bold text-sm leading-tight truncate">Curry4U</p>
            <p className="text-slate-400 text-xs">Admin Dashboard</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-700 hover:text-white shrink-0"
        >
          <X size={18} />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-3">
        {NAV.map(({ label, path, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === '/'}
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl mb-0.5 text-sm font-medium transition-all duration-150 group
              ${isActive
                ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/20'
                : 'text-slate-400 hover:bg-slate-700 hover:text-white'}`
            }
          >
            <Icon size={17} className="shrink-0" />
            <span className="flex-1 truncate">{label}</span>
            <ChevronRight size={14} className="opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
          </NavLink>
        ))}
      </nav>

      {/* Logout */}
      <div className="px-3 py-4 border-t border-slate-700 shrink-0">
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
