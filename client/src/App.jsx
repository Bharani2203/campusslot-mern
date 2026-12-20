import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Navbar from './components/layout/Navbar';
import ProtectedRoute from './components/layout/ProtectedRoute';
import { AuthProvider, useAuth } from './context/AuthContext';
const Login = lazy(() => import('./pages/auth/Login'));
const Register = lazy(() => import('./pages/auth/Register'));
const BrowseResources = lazy(() => import('./pages/student/BrowseResources'));
const ResourceDetail = lazy(() => import('./pages/student/ResourceDetail'));
const MyBookings = lazy(() => import('./pages/student/MyBookings'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const ApprovalQueue = lazy(() => import('./pages/admin/ApprovalQueue'));
const ManageLabs = lazy(() => import('./pages/admin/ManageLabs'));
const LabInspector = lazy(() => import('./pages/admin/LabInspector'));
const ManageEquipment = lazy(() => import('./pages/admin/ManageEquipment'));
const Profile = lazy(() => import('./pages/Profile'));
const BookingVerification = lazy(() => import('./pages/BookingVerification'));

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <div className="page-center"><span className="spinner" />Loading CampusSlot…</div>;
  return <Navigate to={user ? (user.role === 'admin' ? '/admin' : user.role === 'lab_staff' ? '/verify' : '/resources') : '/login'} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Navbar />
        <Suspense fallback={<div className="page-center"><span className="spinner" />Loading CampusSlot…</div>}>
          <Routes>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/resources" element={<ProtectedRoute><BrowseResources /></ProtectedRoute>} />
            <Route path="/resources/:resourceType/:id" element={<ProtectedRoute><ResourceDetail /></ProtectedRoute>} />
            <Route path="/my-bookings" element={<ProtectedRoute><MyBookings /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
            <Route path="/verify" element={<ProtectedRoute allowedRoles={['admin', 'lab_staff']}><BookingVerification /></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute allowedRoles={['admin']}><AdminDashboard /></ProtectedRoute>} />
            <Route path="/admin/approvals" element={<ProtectedRoute allowedRoles={['admin']}><ApprovalQueue /></ProtectedRoute>} />
            <Route path="/admin/labs" element={<ProtectedRoute allowedRoles={['admin']}><ManageLabs /></ProtectedRoute>} />
            <Route path="/admin/labs/:id" element={<ProtectedRoute allowedRoles={['admin']}><LabInspector /></ProtectedRoute>} />
            <Route path="/admin/equipment" element={<ProtectedRoute allowedRoles={['admin']}><ManageEquipment /></ProtectedRoute>} />
            <Route path="*" element={<HomeRedirect />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}
