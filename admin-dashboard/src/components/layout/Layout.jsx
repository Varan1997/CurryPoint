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
  const title = TITLES[pathname] || 'Admin';

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex-1 flex flex-col min-h-screen bg-slate-50">
        <Header title={title} />
        <main className="flex-1 p-6 page-enter overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
