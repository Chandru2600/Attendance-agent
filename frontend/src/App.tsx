import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { Navbar } from './components/Navbar';
import { AIAgentDrawer } from './components/AIAgentDrawer';
import { MobileBottomNav } from './components/MobileBottomNav';
import { NetworkStatusPill } from './components/NetworkStatusPill';
import { UserProfileModal } from './components/UserProfileModal';

// Lazy-load all page components for fast initial load and minimal bundle size
const LandingPage = React.lazy(() => import('./pages/LandingPage').then(m => ({ default: m.LandingPage })));
const LoginPage = React.lazy(() => import('./pages/LoginPage').then(m => ({ default: m.LoginPage })));
const RegisterPage = React.lazy(() => import('./pages/RegisterPage').then(m => ({ default: m.RegisterPage })));
const TeacherDashboard = React.lazy(() => import('./pages/TeacherDashboard').then(m => ({ default: m.TeacherDashboard })));
const StudentDashboard = React.lazy(() => import('./pages/StudentDashboard').then(m => ({ default: m.StudentDashboard })));
const LiveSessionView = React.lazy(() => import('./pages/LiveSessionView').then(m => ({ default: m.LiveSessionView })));
const MarkAttendancePage = React.lazy(() => import('./pages/MarkAttendancePage').then(m => ({ default: m.MarkAttendancePage })));
const FaceRegisterPage = React.lazy(() => import('./pages/FaceRegisterPage').then(m => ({ default: m.FaceRegisterPage })));
const ReportsPage = React.lazy(() => import('./pages/ReportsPage').then(m => ({ default: m.ReportsPage })));

const PageLoader: React.FC = () => (
  <div className="flex items-center justify-center min-h-[60vh] flex-col gap-3">
    <div className="w-9 h-9 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin"></div>
    <span className="text-xs text-slate-400 font-mono tracking-wider">LOADING MODULE...</span>
  </div>
);

const ProtectedRoute: React.FC<{ children: React.ReactNode; roles?: string[] }> = ({
  children,
  roles,
}) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="p-8 text-center text-slate-400 text-sm">Authenticating session...</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (roles && roles.length > 0) {
    const userRole = (user.role || '').toUpperCase().trim();
    const allowed = roles.map((r) => r.toUpperCase().trim());
    if (!allowed.includes(userRole)) {
      return <Navigate to="/" replace />;
    }
  }

  return <>{children}</>;
};

export const AppContent: React.FC = () => {
  const [isAgentOpen, setIsAgentOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100 flex flex-col font-sans">
      <NetworkStatusPill />
      <Navbar
        onOpenAgent={() => setIsAgentOpen(true)}
        onOpenProfile={() => setIsProfileOpen(true)}
      />

      <main className="flex-1 pb-20 sm:pb-0">
        <React.Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Teacher Routes */}
            <Route
              path="/teacher"
              element={
                <ProtectedRoute roles={['TEACHER', 'ADMIN']}>
                  <TeacherDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/live-session/:sessionId"
              element={
                <ProtectedRoute roles={['TEACHER', 'ADMIN']}>
                  <LiveSessionView />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/session/:sessionId"
              element={
                <ProtectedRoute roles={['TEACHER', 'ADMIN']}>
                  <LiveSessionView />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reports"
              element={
                <ProtectedRoute roles={['TEACHER', 'ADMIN']}>
                  <ReportsPage />
                </ProtectedRoute>
              }
            />

            {/* Student Routes */}
            <Route
              path="/student"
              element={
                <ProtectedRoute roles={['STUDENT']}>
                  <StudentDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/mark-attendance/:sessionId"
              element={
                <ProtectedRoute roles={['STUDENT']}>
                  <MarkAttendancePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/face-register"
              element={
                <ProtectedRoute roles={['STUDENT']}>
                  <FaceRegisterPage />
                </ProtectedRoute>
              }
            />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </React.Suspense>
      </main>

      {/* PWA Mobile Bottom Navigation Bar */}
      <MobileBottomNav
        onOpenAgent={() => setIsAgentOpen(true)}
        onOpenProfile={() => setIsProfileOpen(true)}
      />

      <AIAgentDrawer isOpen={isAgentOpen} onClose={() => setIsAgentOpen(false)} />
      <UserProfileModal isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <Router>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </Router>
  );
};

export default App;
