import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/ui/Avatar';

const navItemsConfig = [
  { to: '/dashboard', label: 'Dashboard', icon: 'dashboard', roles: ['admin', 'teacher', 'student'] },
  { to: '/students', label: 'Students', icon: 'school', roles: ['admin', 'teacher'] },
  { to: '/teachers', label: 'Teachers', icon: 'badge', roles: ['admin', 'teacher', 'student'] },
  { to: '/classrooms', label: 'Classrooms', icon: 'meeting_room', roles: ['admin', 'teacher'] },
  { to: '/learning', label: 'Digital Learning', icon: 'menu_book', roles: ['admin', 'teacher', 'student'] },
  { to: '/attendance', label: 'Attendance', icon: 'fact_check', roles: ['admin', 'teacher', 'student'] },
  { to: '/assignments', label: 'Assignments', icon: 'assignment', roles: ['admin', 'teacher', 'student'] },
  { to: '/timetable', label: 'Timetable', icon: 'calendar_month', roles: ['admin', 'teacher', 'student'] },
  {
    to: '/automation',
    label: 'Smart Automation',
    icon: 'sensors',
    roles: ['admin', 'teacher'],
    accent: 'secondary',
  },
  { to: '/analytics', label: 'Performance Analytics', icon: 'analytics', roles: ['admin', 'teacher', 'student'] },
  {
    to: '/notifications',
    label: 'Notifications',
    icon: 'notifications',
    roles: ['admin', 'teacher', 'student'],
    badge: true,
  },
];

const routeTitles = {
  '/dashboard': { admin: 'Admin Dashboard', teacher: 'Teacher Dashboard', student: 'Student Dashboard' },
  '/students': 'Students Directory',
  '/teachers': 'Faculty & Teachers',
  '/classrooms': 'Classrooms Management',
  '/learning': 'Digital Learning Hub',
  '/attendance': 'Attendance Tracking',
  '/assignments': 'Assignments & Evaluations',
  '/timetable': 'Class Timetable',
  '/automation': 'Smart Classroom Automation',
  '/analytics': 'Performance Analytics',
  '/notifications': 'Notifications & Announcements',
  '/settings': 'Account Settings',
};

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const { unreadCount } = useSocket();
  const { isDark, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const role = user?.role || 'student';
  const visibleNav = navItemsConfig.filter((item) => item.roles.includes(role));

  const titleConfig = routeTitles[location.pathname];
  const pageTitle =
    typeof titleConfig === 'object' ? titleConfig[role] || 'Dashboard' : titleConfig || 'E-School 360';

  const handleLogout = async () => {
    await logout();
    showToast('Signed out of E-School 360', 'info');
    navigate('/login');
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    if (role === 'student') {
      navigate(`/learning?search=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      navigate(`/students?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <div className="min-h-screen flex bg-surface overflow-x-hidden">
      {/* Mobile Drawer Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-on-surface/40 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Persistent 260px Left Sidebar */}
      <aside
        id="app-sidebar"
        aria-label="Sidebar"
        className={`fixed lg:static inset-y-0 left-0 z-40 w-[260px] shrink-0 bg-surface-container-lowest border-r border-outline-variant min-h-screen flex flex-col justify-between transition-transform duration-surface-enter ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col gap-gutter-md p-gutter-md overflow-y-auto">
          {/* Brand Header */}
          <div className="flex items-center justify-between px-gutter-sm py-gutter-xs">
            <Link
              to="/dashboard"
              className="flex items-center gap-gutter-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
              onClick={() => setSidebarOpen(false)}
            >
              <div
                className="w-9 h-9 rounded-md bg-primary flex items-center justify-center text-on-primary shadow-sm"
                aria-hidden="true"
              >
                <svg
                  className="w-5 h-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                  <path d="M6 12v5c3 3 9 3 12 0v-5" />
                  <circle cx="19" cy="5" r="2" fill="currentColor" stroke="none" />
                </svg>
              </div>
              <div>
                <span className="font-headline text-title-md text-on-surface block">E-School 360</span>
                <span className="font-label text-label-sm text-outline block">Smart Campus</span>
              </div>
            </Link>
            <button
              type="button"
              className="lg:hidden text-on-surface-variant p-1 cursor-pointer"
              aria-label="Close navigation"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          {/* Primary Nav */}
          <nav aria-label="Primary Navigation" className="flex flex-col gap-gutter-xs">
            {visibleNav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) => {
                  if (isActive) {
                    return item.accent === 'secondary'
                      ? 'flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded-md bg-secondary-container text-secondary font-label text-label-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary'
                      : 'flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded-md bg-primary-container text-primary font-label text-label-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';
                  }
                  return 'flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded-md text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface font-label text-label-lg transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';
                }}
              >
                <span className="flex items-center gap-gutter-sm">
                  <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                  <span>{item.label}</span>
                </span>
                {item.badge && unreadCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-secondary text-on-secondary font-label text-label-sm tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Bottom Settings + Logout */}
        <div className="p-gutter-md border-t border-outline-variant flex flex-col gap-gutter-xs">
          <NavLink
            to="/settings"
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              isActive
                ? 'flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-md bg-primary-container text-primary font-label text-label-lg'
                : 'flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-md text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface font-label text-label-lg transition-colors duration-state-change'
            }
          >
            <span className="material-symbols-outlined text-[20px]">settings</span>
            <span>Settings</span>
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-md text-error hover:bg-error-container/50 font-label text-label-lg transition-colors duration-state-change cursor-pointer text-left"
          >
            <span className="material-symbols-outlined text-[20px]">logout</span>
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-surface-container-lowest border-b border-outline-variant px-gutter-md lg:px-gutter-lg flex items-center justify-between gap-gutter-md sticky top-0 z-20">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <button
              type="button"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-md border border-outline-variant text-on-surface cursor-pointer shrink-0"
              aria-label="Open navigation"
              onClick={() => setSidebarOpen(true)}
            >
              <span className="material-symbols-outlined text-[20px]">menu</span>
            </button>
            <h1 className="font-headline text-headline-md text-on-surface truncate">{pageTitle}</h1>
          </div>

          <div className="flex items-center gap-gutter-sm sm:gap-gutter-md">
            <form onSubmit={handleSearchSubmit} className="hidden md:flex items-center relative w-64">
              <span className="material-symbols-outlined text-[18px] text-outline absolute left-3 pointer-events-none">
                search
              </span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={role === 'student' ? 'Search subjects, notes...' : 'Search students, classes...'}
                aria-label="Global workspace search"
                className="w-full rounded-md border border-outline-variant bg-surface pl-9 pr-gutter-md py-1.5 font-body text-body-sm text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            </form>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:bg-surface-container-low transition-colors duration-state-change cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">
                {isDark ? 'light_mode' : 'dark_mode'}
              </span>
            </button>

            <Link
              to="/notifications"
              aria-label="Open notifications"
              className="relative inline-flex items-center justify-center w-10 h-10 rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:bg-surface-container-low transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[20px]">notifications</span>
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-error text-on-error font-label text-label-sm flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </Link>

            <Link
              to="/settings"
              className="flex items-center gap-gutter-sm pl-gutter-sm border-l border-outline-variant"
            >
              <Avatar name={user?.name} role={role} />
              <div className="hidden sm:block">
                <span className="font-label text-label-md text-on-surface block">{user?.name}</span>
                <span className="font-body text-body-sm text-on-surface-variant block capitalize">
                  {user?.title || `${role} Portal`}
                </span>
              </div>
            </Link>
          </div>
        </header>

        <main className="p-gutter-md lg:p-gutter-lg max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
