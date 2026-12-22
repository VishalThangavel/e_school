import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { getApiError } from '../services/api';
import Badge from '../components/ui/Badge';

export default function SettingsPage() {
  const { user, updateProfile } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    title: user?.title || '',
    currentPassword: '',
    newPassword: '',
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        phone: form.phone,
        title: form.title,
      };
      if (form.newPassword) {
        payload.currentPassword = form.currentPassword;
        payload.newPassword = form.newPassword;
      }
      await updateProfile(payload);
      showToast('Account settings updated', 'success');
      setForm((prev) => ({ ...prev, currentPassword: '', newPassword: '' }));
    } catch (err) {
      showToast(getApiError(err, 'Could not update profile'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
      <article className="lg:col-span-4 card-surface p-gutter-lg flex flex-col gap-gutter-md h-fit">
        <div>
          <span className="font-label text-label-md text-on-surface-variant block">Account Identity</span>
          <h2 className="font-headline text-title-lg text-on-surface mt-1">{user?.name}</h2>
          <p className="font-body text-body-sm text-on-surface-variant">{user?.email}</p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <Badge variant="primary" className="capitalize">
            Role: {user?.role}
          </Badge>
          <Badge variant="success">Active</Badge>
        </div>
        {user?.studentProfile && (
          <div className="p-gutter-md rounded-md bg-surface-container-low text-body-sm text-on-surface-variant flex flex-col gap-1">
            <span>Student ID: {user.studentProfile.studentId}</span>
            <span>
              Class: {user.studentProfile.grade}-{user.studentProfile.section}
            </span>
          </div>
        )}
        {user?.teacherProfile && (
          <div className="p-gutter-md rounded-md bg-surface-container-low text-body-sm text-on-surface-variant flex flex-col gap-1">
            <span>Faculty ID: {user.teacherProfile.teacherId}</span>
            <span>Department: {user.teacherProfile.department}</span>
          </div>
        )}

        <div className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between">
          <div>
            <span className="font-label text-label-md text-on-surface block">Appearance</span>
            <span className="font-body text-body-sm text-on-surface-variant">
              {isDark ? 'Dark mode active' : 'Light mode active'}
            </span>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded-md border border-outline-variant hover:bg-surface-container-low font-label text-label-md cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">
              {isDark ? 'light_mode' : 'dark_mode'}
            </span>
            <span>{isDark ? 'Light' : 'Dark'}</span>
          </button>
        </div>
      </article>

      <article className="lg:col-span-8 card-surface p-gutter-lg">
        <h2 className="font-headline text-title-lg text-on-surface mb-gutter-md">
          Profile & Security Preferences
        </h2>
        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Full Name</span>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Phone Number</span>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
          </div>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Display Title</span>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>

          <hr className="border-outline-variant my-gutter-xs" />

          <h3 className="font-headline text-title-md text-on-surface">Change Password (Optional)</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Current Password</span>
              <input
                type="password"
                value={form.currentPassword}
                onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
                placeholder="Enter current password"
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">New Password</span>
              <input
                type="password"
                minLength={6}
                value={form.newPassword}
                onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
                placeholder="Min 6 characters"
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
          </div>

          <div className="flex justify-end pt-gutter-sm">
            <button
              type="submit"
              disabled={saving}
              className="px-gutter-lg py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-lg cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        </form>
      </article>
    </div>
  );
}
