import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function ProtectedRoute({ children, allowedRoles = ['student', 'admin', 'lab_staff'] }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <div className="page-center"><span className="spinner" />Checking your session…</div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (!allowedRoles.includes(user.role)) return <Navigate to="/resources" replace />;
  return children;
}
