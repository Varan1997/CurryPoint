import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Toaster } from 'react-hot-toast';
import Layout from './components/layout/Layout';
import Login         from './pages/Auth/Login';
import Dashboard     from './pages/Dashboard';
import BusinessUnits from './pages/BusinessUnits';
import ServiceAreas  from './pages/ServiceAreas';
import FoodPoints    from './pages/FoodPoints';
import Partners      from './pages/Partners';
import Customers     from './pages/Customers';
import MenuPage      from './pages/Menu';
import Schedules     from './pages/Schedules';
import Orders        from './pages/Orders';
import Groups        from './pages/Groups';
import Deliveries    from './pages/Deliveries';
import Returns       from './pages/Returns';
import Payments      from './pages/Payments';
import Wallets       from './pages/Wallets';
import Expenses      from './pages/Expenses';
import Reports       from './pages/Reports';
import AuditLogs     from './pages/AuditLogs';
import Notifications from './pages/Notifications';

function ProtectedRoute({ children }) {
  const { token } = useSelector((s) => s.auth);
  return token ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          className: 'text-sm font-medium',
          success: { iconTheme: { primary: '#10b981', secondary: '#fff' } },
          error:   { iconTheme: { primary: '#ef4444', secondary: '#fff' } },
        }}
      />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <Layout>
                <Routes>
                  <Route path="/"                element={<Dashboard />} />
                  <Route path="/business-units"  element={<BusinessUnits />} />
                  <Route path="/service-areas"   element={<ServiceAreas />} />
                  <Route path="/food-points"     element={<FoodPoints />} />
                  <Route path="/partners"        element={<Partners />} />
                  <Route path="/customers"       element={<Customers />} />
                  <Route path="/notifications"   element={<Notifications />} />
                  <Route path="/menu"            element={<MenuPage />} />
                  <Route path="/schedules"       element={<Schedules />} />
                  <Route path="/orders"          element={<Orders />} />
                  <Route path="/groups"          element={<Groups />} />
                  <Route path="/deliveries"      element={<Deliveries />} />
                  <Route path="/returns"         element={<Returns />} />
                  <Route path="/payments"        element={<Payments />} />
                  <Route path="/wallets"         element={<Wallets />} />
                  <Route path="/expenses"        element={<Expenses />} />
                  <Route path="/reports"         element={<Reports />} />
                  <Route path="/audit-logs"      element={<AuditLogs />} />
                  <Route path="*"               element={<Navigate to="/" />} />
                </Routes>
              </Layout>
            </ProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
