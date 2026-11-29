import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { ProtectedRoute } from './components/ProtectedRoute';

// Student Pages
import { StudentLogin } from './pages/student/StudentLogin';
import { StudentRegister } from './pages/student/StudentRegister';
import { StudentDashboard } from './pages/student/StudentDashboard';
import { MedicalLeaveForm } from './pages/student/MedicalLeaveForm';

// Administrative Pages
import { AdminLogin } from './pages/admin/AdminLogin';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { HodDashboard } from './pages/hod/HodDashboard';
import { DeanDashboard } from './pages/dean/DeanDashboard';

const AppRoutes: React.FC = () => {
  const { userProfile, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-12 h-12 border-4 border-blue-900 border-t-amber-500 rounded-full animate-spin"></div>
          <p className="text-xs font-semibold text-slate-600">Initializing DAV Medical Portal...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 font-sans">
      <Header />
      <main className="flex-1">
        <Routes>
          {/* Root Redirect */}
          <Route 
            path="/" 
            element={
              userProfile ? (
                userProfile.role === 'admin' ? (
                  <Navigate to="/admin/dashboard" replace />
                ) : userProfile.role === 'hod' ? (
                  <Navigate to="/hod/dashboard" replace />
                ) : userProfile.role === 'dean' ? (
                  <Navigate to="/dean/dashboard" replace />
                ) : (
                  <Navigate to="/student/dashboard" replace />
                )
              ) : (
                <Navigate to="/student/login" replace />
              )
            } 
          />

          {/* Student Public Routes */}
          <Route path="/student/login" element={<StudentLogin />} />
          <Route path="/student/register" element={<StudentRegister />} />

          {/* Student Protected Routes */}
          <Route 
            path="/student/dashboard" 
            element={
              <ProtectedRoute allowedRole="student">
                <StudentDashboard />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/student/medical-leave" 
            element={
              <ProtectedRoute allowedRole="student">
                <MedicalLeaveForm />
              </ProtectedRoute>
            } 
          />

          {/* Administrative Routes */}
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route 
            path="/admin/dashboard" 
            element={
              <ProtectedRoute allowedRole="admin">
                <AdminDashboard />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/hod/dashboard" 
            element={
              <ProtectedRoute allowedRole="hod">
                <HodDashboard />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/dean/dashboard" 
            element={
              <ProtectedRoute allowedRole="dean">
                <DeanDashboard />
              </ProtectedRoute>
            } 
          />

          {/* Fallback wildcard */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <Router>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </Router>
  );
};

export default App;
