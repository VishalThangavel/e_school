import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import DashboardLayout from './layouts/DashboardLayout';
import LoadingSpinner from './components/ui/LoadingSpinner';

const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const TeacherDashboard = lazy(() => import('./pages/TeacherDashboard'));
const StudentDashboard = lazy(() => import('./pages/StudentDashboard'));
const StudentsPage = lazy(() => import('./pages/StudentsPage'));
const TeachersPage = lazy(() => import('./pages/TeachersPage'));
const ClassroomsPage = lazy(() => import('./pages/ClassroomsPage'));
const LearningPage = lazy(() => import('./pages/LearningPage'));
const AttendancePage = lazy(() => import('./pages/AttendancePage'));
const AssignmentsPage = lazy(() => import('./pages/AssignmentsPage'));
const TimetablePage = lazy(() => import('./pages/TimetablePage'));
const SmartAutomationPage = lazy(() => import('./pages/SmartAutomationPage'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <LoadingSpinner label="Verifying session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

function PublicOnlyRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return null;
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return children;
}

function DashboardRouter() {
  const { user } = useAuth();
  if (user?.role === 'admin') return <AdminDashboard />;
  if (user?.role === 'teacher') return <TeacherDashboard />;
  return <StudentDashboard />;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <SocketProvider>
            <BrowserRouter>
              <Suspense
                fallback={
                  <div className="min-h-screen flex items-center justify-center bg-surface">
                    <LoadingSpinner label="Loading module..." />
                  </div>
                }
              >
                <Routes>
                  <Route
                    path="/login"
                    element={
                      <PublicOnlyRoute>
                        <LoginPage />
                      </PublicOnlyRoute>
                    }
                  />
                  <Route
                    path="/register"
                    element={
                      <PublicOnlyRoute>
                        <RegisterPage />
                      </PublicOnlyRoute>
                    }
                  />

                  <Route
                    path="/"
                    element={
                      <ProtectedRoute>
                        <DashboardLayout />
                      </ProtectedRoute>
                    }
                  >
                    <Route index element={<Navigate to="/dashboard" replace />} />
                    <Route path="dashboard" element={<DashboardRouter />} />
                    <Route
                      path="students"
                      element={
                        <ProtectedRoute allowedRoles={['admin', 'teacher']}>
                          <StudentsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route path="teachers" element={<TeachersPage />} />
                    <Route
                      path="classrooms"
                      element={
                        <ProtectedRoute allowedRoles={['admin', 'teacher']}>
                          <ClassroomsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route path="learning" element={<LearningPage />} />
                    <Route path="attendance" element={<AttendancePage />} />
                    <Route path="assignments" element={<AssignmentsPage />} />
                    <Route path="timetable" element={<TimetablePage />} />
                    <Route
                      path="automation"
                      element={
                        <ProtectedRoute allowedRoles={['admin', 'teacher']}>
                          <SmartAutomationPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route path="analytics" element={<AnalyticsPage />} />
                    <Route path="notifications" element={<NotificationsPage />} />
                    <Route path="settings" element={<SettingsPage />} />
                  </Route>

                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </SocketProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
