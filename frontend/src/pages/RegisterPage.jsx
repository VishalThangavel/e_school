import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { getApiError } from '../services/api';

export default function RegisterPage() {
  const { register } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'student',
    grade: 'Grade 10',
    section: 'A',
    department: 'Physics',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Full name is required.');
      return;
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const user = await register(form);
      showToast(`Account created for ${user.name}`, 'success');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(getApiError(err, 'Registration failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-gutter-md lg:p-gutter-xl relative">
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

      <div className="w-full max-w-lg card-surface p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-gutter-sm">
            <div className="w-9 h-9 rounded-md bg-primary flex items-center justify-center text-on-primary shadow-sm">
              <span className="material-symbols-outlined text-[20px]">school</span>
            </div>
            <div>
              <h1 className="font-headline text-headline-md text-on-surface">
                Create E-School 360 Account
              </h1>
              <p className="font-body text-body-sm text-on-surface-variant">
                Register as a Student or Faculty Member
              </p>
            </div>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-md bg-error-container border border-error/30 p-gutter-md flex items-start gap-gutter-sm"
          >
            <span className="material-symbols-outlined text-error text-[18px]">error</span>
            <p className="font-body text-body-sm text-on-error-container">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Full Name</span>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Siddharth Rao"
              className="w-full rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Email Address</span>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="name@eschool360.edu"
              className="w-full rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Account Role</span>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              >
                <option value="student">Student</option>
                <option value="teacher">Teacher</option>
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Password</span>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Min 6 characters"
                className="w-full rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            </label>
          </div>

          {form.role === 'student' && (
            <div className="grid grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Grade</span>
                <select
                  value={form.grade}
                  onChange={(e) => setForm({ ...form, grade: e.target.value })}
                  className="w-full rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md"
                >
                  <option value="Grade 9">Grade 9</option>
                  <option value="Grade 10">Grade 10</option>
                  <option value="Grade 11">Grade 11</option>
                  <option value="Grade 12">Grade 12</option>
                </select>
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Section</span>
                <select
                  value={form.section}
                  onChange={(e) => setForm({ ...form, section: e.target.value })}
                  className="w-full rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md"
                >
                  <option value="A">Section A</option>
                  <option value="B">Section B</option>
                  <option value="C">Section C</option>
                  <option value="D">Section D</option>
                </select>
              </label>
            </div>
          )}

          {form.role === 'teacher' && (
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Department</span>
              <input
                type="text"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                placeholder="e.g. Physics, Mathematics, Computer Science"
                className="w-full rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
          )}

          <p className="font-body text-body-sm text-on-surface-variant">
            Administrator accounts are provisioned internally by campus IT and cannot be created via
            public sign-up.
          </p>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm min-h-[44px] rounded-md bg-primary text-on-primary shadow-sm hover:bg-on-primary-container transition-colors cursor-pointer disabled:opacity-60"
          >
            <span className="font-label text-label-lg">
              {submitting ? 'Creating Account...' : 'Register & Enter Portal'}
            </span>
          </button>
        </form>

        <p className="text-center font-body text-body-sm text-on-surface-variant">
          Already have an account?{' '}
          <Link to="/login" className="font-label text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
