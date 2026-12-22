import { useCallback, useEffect, useState } from 'react';
import api, { getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import Modal from '../components/ui/Modal';

export default function NotificationsPage() {
  const { user } = useAuth();
  const { socket, setUnreadCount } = useSocket();
  const { showToast } = useToast();
  const isStaff = user?.role === 'admin' || user?.role === 'teacher';

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [form, setForm] = useState({
    title: '',
    message: '',
    category: 'announcement',
    severity: 'info',
  });

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/notifications');
      setItems(res.data.data || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch (err) {
      showToast(getApiError(err, 'Failed to load notifications'), 'error');
    } finally {
      setLoading(false);
    }
  }, [setUnreadCount, showToast]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!socket) return undefined;
    const onNew = () => loadNotifications();
    socket.on('notification:new', onNew);
    return () => socket.off('notification:new', onNew);
  }, [socket, loadNotifications]);

  const markRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      loadNotifications();
    } catch (err) {
      showToast(getApiError(err, 'Could not mark notification as read'), 'error');
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      showToast('All notifications marked as read', 'success');
      loadNotifications();
    } catch (err) {
      showToast(getApiError(err, 'Action failed'), 'error');
    }
  };

  const handleBroadcast = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      await api.post('/notifications', {
        ...form,
        targetRoles: ['admin', 'teacher', 'student'],
      });
      showToast('Announcement broadcasted to campus', 'success');
      setModalOpen(false);
      setForm({ title: '', message: '', category: 'announcement', severity: 'info' });
      loadNotifications();
    } catch (err) {
      showToast(getApiError(err, 'Broadcast failed'), 'error');
    } finally {
      setSending(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <p className="font-body text-body-md text-on-surface-variant">
          Real-time announcements, assignment reminders, and smart classroom alerts
        </p>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={markAllRead}
            className="px-gutter-md py-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low font-label text-label-md cursor-pointer"
          >
            Mark All Read
          </button>
          {isStaff && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-md cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">campaign</span>
              <span>Post Announcement</span>
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState icon="notifications_none" title="You are all caught up!" />
      ) : (
        <div className="flex flex-col gap-gutter-sm">
          {items.map((n) => (
            <article
              key={n._id}
              className={`card-surface p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md ${
                !n.isRead ? 'border-l-4 border-l-primary' : ''
              }`}
            >
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <Badge variant={n.severity === 'warning' ? 'warning' : 'primary'}>
                    {n.category}
                  </Badge>
                  <h2 className="font-headline text-title-md text-on-surface">{n.title}</h2>
                  {!n.isRead && <Badge variant="secondary">New</Badge>}
                </div>
                <p className="font-body text-body-md text-on-surface-variant">{n.message}</p>
                <span className="font-body text-body-sm text-outline">
                  By {n.authorName} · {new Date(n.createdAt).toLocaleString()}
                </span>
              </div>
              {!n.isRead && (
                <button
                  type="button"
                  onClick={() => markRead(n._id)}
                  className="px-gutter-md py-1.5 rounded-md border border-outline-variant hover:bg-surface-container-low font-label text-label-md shrink-0 cursor-pointer"
                >
                  Mark Read
                </button>
              )}
            </article>
          ))}
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Broadcast Announcement">
        <form onSubmit={handleBroadcast} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Headline</span>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Campus Holiday Notice"
              className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Category</span>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              >
                <option value="announcement">Announcement</option>
                <option value="assignment">Assignment</option>
                <option value="iot">Smart Classroom</option>
                <option value="system">System</option>
              </select>
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Severity</span>
              <select
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              >
                <option value="info">Info</option>
                <option value="warning">Warning</option>
                <option value="success">Success</option>
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Message</span>
            <textarea
              required
              rows={3}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
          <div className="flex justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-gutter-md py-gutter-sm rounded-md border border-outline-variant font-label text-label-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending}
              className="px-gutter-lg py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-md cursor-pointer"
            >
              {sending ? 'Sending...' : 'Send Broadcast'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
