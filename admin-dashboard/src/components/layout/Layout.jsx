import { useEffect, useState } from 'react';
import Sidebar from './Sidebar';
import Header from './Header';
import { useLocation } from 'react-router-dom';

const TITLES = {
  '/':               'Dashboard',
  '/business-units': 'Business Units',
  '/service-areas':  'Service Areas',
  '/food-points':    'Food Points',
  '/partners':       'Delivery Partners',
  '/customers':      'Customers',
  '/notifications':  'Notifications',
  '/menu':           'Daily Menu',
  '/schedules':      'Booking Schedules',
  '/orders':         'Orders',
  '/groups':         'Delivery Groups',
  '/deliveries':     'Deliveries',
  '/returns':        'Returns',
  '/payments':       'Payments',
  '/wallets':        'Partner Wallets',
  '/expenses':       'Expenses',
  '/reports':        'Reports & Analytics',
  '/audit-logs':     'Audit Logs',
};

export default function Layout({ children }) {
  const { pathname } = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const title = TITLES[pathname] || 'Admin';

  // Close the drawer whenever the route changes
  useEffect(() => { setSidebarOpen(false); }, [pathname]);

  // Close on Escape
  useEffect(() => {
    if (!sidebarOpen) return;
    const onKey = (e) => { if (e.key === 'Escape') setSidebarOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sidebarOpen]);

  return (
    <div className="flex min-h-[100dvh] w-full overflow-x-hidden">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-[1px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}
      <div className="flex-1 flex flex-col min-w-0 min-h-[100dvh] bg-slate-50">
        <Header title={title} onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1 min-w-0 p-3 sm:p-4 lg:p-6 page-enter overflow-x-hidden">
          {children}
        </main>
      </div>
    </div>
  );
}
