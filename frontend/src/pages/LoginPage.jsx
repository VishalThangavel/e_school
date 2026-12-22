import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import campusHero from '../assets/campus-hero.png';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { getApiError } from '../services/api';

const roleConfig = {
  admin: {
    email: 'principal.verma@eschool360.edu',
    label: 'Sign In as Admin',
    icon: 'admin_panel_settings',
    title: 'Admin',
  },
  teacher: {
    email: 'priya.nair@eschool360.edu',
    label: 'Sign In as Teacher',
    icon: 'co_present',
    title: 'Teacher',
  },
  student: {
    email: 'aarav.sharma@eschool360.edu',
    label: 'Sign In as Student',
    icon: 'school',
    title: 'Student',
  },
};

export default function LoginPage() {
  const { login } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [role, setRole] = useState('admin');
  const [email, setEmail] = useState(roleConfig.admin.email);
  const [password, setPassword] = useState('Password@123');
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [showForgotBanner, setShowForgotBanner] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleRoleSwitch = (nextRole) => {
    setRole(nextRole);
    setEmail(roleConfig[nextRole].email);
    setPassword('Password@123');
    setError('');
  };

  const performLogin = async (creds) => {
    setSubmitting(true);
    setError('');
    try {
      const user = await login(creds);
      showToast(`Welcome back, ${user.name}`, 'success');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(getApiError(err, 'Unable to sign in. Please verify your credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }
    performLogin({ email: email.trim(), password, role });
  };

  const handleQuickDemo = (demoRole) => {
    handleRoleSwitch(demoRole);
    performLogin({
      email: roleConfig[demoRole].email,
      password: 'Password@123',
      role: demoRole,
    });
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand & Illustration Panel */}
      <section className="lg:col-span-6 bg-primary-container/60 border-b lg:border-b-0 lg:border-r border-outline-variant p-gutter-lg lg:p-gutter-xl flex flex-col justify-between gap-gutter-lg">
        <div className="flex items-center gap-gutter-sm">
          <div
            className="w-10 h-10 rounded-md bg-primary flex items-center justify-center text-on-primary shadow-sm"
            aria-hidden="true"
          >
            <svg
              className="w-6 h-6"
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
            <span className="font-headline text-title-lg text-on-surface block">E-School 360</span>
            <span className="font-body text-body-sm text-on-surface-variant block">
              Unified Digital Education Platform
            </span>
          </div>
        </div>

        <div className="max-w-lg mx-auto w-full flex flex-col gap-gutter-lg">
          <div className="rounded-xl overflow-hidden border border-outline-variant bg-surface-container-lowest shadow-sm">
            <img
              src={campusHero}
              alt="E-School 360 connected smart classroom and digital learning workspace"
              className="w-full h-auto object-cover"
            />
          </div>
          <div className="flex flex-col gap-gutter-sm">
            <h1 className="font-headline text-headline-lg text-on-surface">
              One connected workspace for learning, analytics, and smart classrooms.
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Manage attendance, digital coursework, academic progress, and live classroom IoT devices
              from any web browser or tablet.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
            <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-primary text-[20px]">menu_book</span>
              <span className="font-label text-label-md text-on-surface">Digital LMS</span>
            </div>
            <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-secondary text-[20px]">sensors</span>
              <span className="font-label text-label-md text-on-surface">Smart IoT Rooms</span>
            </div>
            <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-primary text-[20px]">analytics</span>
              <span className="font-label text-label-md text-on-surface">Live Analytics</span>
            </div>
          </div>
        </div>

        <p className="font-body text-body-sm text-on-surface-variant">
          © 2026 E-School 360 Campus Cloud · Academic Session 2026–2027
        </p>
      </section>

      {/* Right Authentication Form Panel */}
      <main className="lg:col-span-6 flex items-center justify-center p-gutter-lg lg:p-gutter-xl bg-surface relative">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="absolute top-4 right-4 inline-flex items-center justify-center w-10 h-10 rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:bg-surface-container-low cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">
            {isDark ? 'light_mode' : 'dark_mode'}
          </span>
        </button>
        <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg sm:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-lg text-on-surface">Sign in to your account</h2>
            <p className="font-body text-body-md text-on-surface-variant">
              Select your role and enter your institutional credentials.
            </p>
          </div>

          {/* Role Selector */}
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Select Role</span>
            <div
              className="grid grid-cols-3 gap-gutter-sm p-gutter-xs bg-surface-container-low rounded-md border border-outline-variant"
              role="tablist"
              aria-label="User role"
            >
              {Object.entries(roleConfig).map(([key, cfg]) => {
                const active = role === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleRoleSwitch(key)}
                    className={`flex items-center justify-center gap-gutter-xs py-gutter-sm px-gutter-sm rounded-sm font-label text-label-md transition-colors duration-state-change cursor-pointer ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      {cfg.icon}
                    </span>
                    <span>{cfg.title}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-md bg-error-container border border-error/30 p-gutter-md flex items-start gap-gutter-sm"
            >
              <span className="material-symbols-outlined text-error text-[18px] mt-0.5">error</span>
              <p className="font-body text-body-sm text-on-error-container">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Institutional Email</span>
              <div className="relative flex items-center">
                <span
                  className="material-symbols-outlined text-[18px] text-outline absolute left-3 pointer-events-none"
                  aria-hidden="true"
                >
                  mail
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@eschool360.edu"
                  inputMode="email"
                  className="w-full rounded-md border border-outline-variant bg-surface-container-lowest pl-10 pr-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none transition-colors duration-state-change"
                />
              </div>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Password</span>
              <div className="relative flex items-center">
                <span
                  className="material-symbols-outlined text-[18px] text-outline absolute left-3 pointer-events-none"
                  aria-hidden="true"
                >
                  lock
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="w-full rounded-md border border-outline-variant bg-surface-container-lowest pl-10 pr-10 py-gutter-sm font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none transition-colors duration-state-change"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 text-outline hover:text-on-surface cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </label>

            <div className="flex items-center justify-between gap-gutter-sm">
              <label className="inline-flex items-center gap-gutter-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={keepSignedIn}
                  onChange={(e) => setKeepSignedIn(e.target.checked)}
                  className="rounded-sm border-outline-variant text-primary focus:ring-primary"
                />
                <span className="font-body text-body-sm text-on-surface-variant">Keep me signed in</span>
              </label>
              <button
                type="button"
                onClick={() => setShowForgotBanner((prev) => !prev)}
                className="font-label text-label-md text-primary hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>

            {showForgotBanner && (
              <div className="rounded-md bg-primary-container border border-outline-variant p-gutter-md flex items-start gap-gutter-sm">
                <span className="material-symbols-outlined text-primary text-[18px] mt-0.5">info</span>
                <p className="font-body text-body-sm text-on-primary-container">
                  Demo accounts use password <code className="font-mono">Password@123</code>. Contact
                  Campus IT Desk to reset institutional credentials.
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm min-h-[44px] rounded-md bg-primary text-on-primary shadow-sm hover:bg-on-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors duration-state-change cursor-pointer disabled:opacity-60"
            >
              <span className="font-label text-label-lg">
                {submitting ? 'Signing In...' : roleConfig[role].label}
              </span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </form>

          <div className="pt-gutter-md border-t border-outline-variant flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-body text-body-sm text-on-surface-variant">Quick Demo Portal</span>
              <div className="flex items-center gap-gutter-sm">
                {['admin', 'teacher', 'student'].map((demoRole, idx) => (
                  <span key={demoRole} className="inline-flex items-center gap-gutter-sm">
                    {idx > 0 && <span className="text-outline-variant">·</span>}
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleQuickDemo(demoRole)}
                      className="font-label text-label-md text-primary hover:underline capitalize cursor-pointer"
                    >
                      {demoRole}
                    </button>
                  </span>
                ))}
              </div>
            </div>
            <div className="text-center font-body text-body-sm text-on-surface-variant">
              New to E-School 360?{' '}
              <Link to="/register" className="font-label text-primary hover:underline">
                Create an account
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
