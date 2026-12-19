import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminDashboard } from './pages/AdminDashboard';
import { UserDashboard } from './pages/UserDashboard';

export function App() {
  const isAdminQueryOrHash =
    typeof window !== 'undefined' &&
    (window.location.hash === '#/admin' ||
      new URLSearchParams(window.location.search).get('admin') === '1');

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={isAdminQueryOrHash ? <AdminDashboard /> : <UserDashboard />}
        />
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/admin/*" element={<AdminDashboard />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
