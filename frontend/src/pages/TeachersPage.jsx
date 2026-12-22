import { useCallback, useEffect, useState } from 'react';
import api, { getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import Modal from '../components/ui/Modal';

export default function TeachersPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [teachers, setTeachers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [viewTeacher, setViewTeacher] = useState(null);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    department: 'Physics',
    qualification: 'M.Sc., B.Ed.',
    assignedClasses: 'Grade 10-A, Grade 11-B',
    phone: '',
    status: 'Active',
  });

  const isAdmin = user?.role === 'admin';

  const loadTeachers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/teachers', {
        params: {
          department,
          status: statusFilter,
          search: search || undefined,
          page,
          limit: 9,
        },
      });
      setTeachers(res.data.data || []);
      if (res.data.pagination) setPagination(res.data.pagination);
    } catch (err) {
      showToast(getApiError(err, 'Failed to load faculty'), 'error');
    } finally {
      setLoading(false);
    }
  }, [department, statusFilter, search, page, showToast]);

  useEffect(() => {
    loadTeachers();
  }, [loadTeachers]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      email: '',
      department: 'Physics',
      qualification: 'M.Sc., B.Ed.',
      assignedClasses: 'Grade 10-A',
      phone: '',
      status: 'Active',
    });
    setModalOpen(true);
  };

  const openEdit = (t) => {
    setEditing(t);
    setForm({
      name: t.name,
      email: t.email,
      department: t.department,
      qualification: t.qualification || '',
      assignedClasses: (t.assignedClasses || []).join(', '),
      phone: t.phone || '',
      status: t.status || 'Active',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const { name, department: dept, qualification, assignedClasses, phone, status } = form;
        await api.put(`/teachers/${editing._id}`, {
          name,
          department: dept,
          qualification,
          assignedClasses,
          phone,
          status,
        });
        showToast(`Updated ${form.name}`, 'success');
      } else {
        await api.post('/teachers', form);
        showToast(`Added ${form.name} to faculty`, 'success');
      }
      setModalOpen(false);
      loadTeachers();
    } catch (err) {
      showToast(getApiError(err, 'Could not save teacher'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (t) => {
    try {
      await api.delete(`/teachers/${t._id}`);
      showToast(`Removed ${t.name}`, 'info');
      loadTeachers();
    } catch (err) {
      showToast(getApiError(err, 'Delete failed'), 'error');
    }
  };

  return (
    <>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search faculty by name or department..."
            className="w-64 rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-sm"
          />
          <select
            value={department}
            onChange={(e) => {
              setDepartment(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-sm"
          >
            <option value="All">All Departments</option>
            <option value="Physics">Physics</option>
            <option value="Mathematics">Mathematics</option>
            <option value="Computer Science">Computer Science</option>
            <option value="Biology">Biology</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-sm"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="On Leave">On Leave</option>
          </select>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-lg cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">person_add</span>
            <span>Add Teacher</span>
          </button>
        )}
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : teachers.length === 0 ? (
        <EmptyState icon="badge" title="No faculty records found" />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-md">
            {teachers.map((t) => (
              <article key={t._id} className="card-surface p-gutter-lg flex flex-col justify-between gap-gutter-md">
                <header className="flex items-start justify-between gap-gutter-sm">
                  <div>
                    <span className="font-mono text-mono-sm text-primary block">{t.teacherId}</span>
                    <h2 className="font-headline text-title-md text-on-surface mt-0.5">{t.name}</h2>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      {t.department} · {t.qualification}
                    </p>
                  </div>
                  <Badge variant={t.status === 'Active' ? 'success' : 'warning'}>{t.status}</Badge>
                </header>

                <div className="flex flex-col gap-gutter-xs text-body-sm text-on-surface-variant">
                  <span>Email: {t.email}</span>
                  <span>Classes: {(t.assignedClasses || []).join(', ') || 'Unassigned'}</span>
                </div>

                <div className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between gap-gutter-xs">
                  <button
                    type="button"
                    onClick={() => setViewTeacher(t)}
                    className="px-gutter-md py-1.5 rounded-md border border-outline-variant hover:bg-surface-container-low font-label text-label-md cursor-pointer"
                  >
                    View Profile
                  </button>
                  {isAdmin && (
                    <div className="flex items-center gap-gutter-xs">
                      <button
                        type="button"
                        onClick={() => openEdit(t)}
                        className="px-gutter-md py-1.5 rounded-md border border-outline-variant hover:bg-surface-container-low font-label text-label-md cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(t)}
                        className="px-gutter-md py-1.5 rounded-md border border-error/30 text-error hover:bg-error-container/40 font-label text-label-md cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-gutter-sm">
              <span className="font-body text-body-sm text-on-surface-variant">
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} faculty)
              </span>
              <div className="flex items-center gap-gutter-xs">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-gutter-md py-1 rounded-md border border-outline-variant font-label text-label-md cursor-pointer disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-gutter-md py-1 rounded-md border border-outline-variant font-label text-label-md cursor-pointer disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* View Faculty Profile Modal */}
      <Modal
        isOpen={Boolean(viewTeacher)}
        onClose={() => setViewTeacher(null)}
        title={viewTeacher?.name || 'Faculty Profile'}
        subtitle={`${viewTeacher?.teacherId || ''} · ${viewTeacher?.department || ''}`}
      >
        {viewTeacher && (
          <div className="flex flex-col gap-gutter-sm font-body text-body-md">
            <div>
              <strong>Qualification:</strong> {viewTeacher.qualification}
            </div>
            <div>
              <strong>Email:</strong> {viewTeacher.email}
            </div>
            {viewTeacher.phone && (
              <div>
                <strong>Phone:</strong> {viewTeacher.phone}
              </div>
            )}
            <div>
              <strong>Assigned Classes:</strong>{' '}
              {(viewTeacher.assignedClasses || []).join(', ') || 'None'}
            </div>
            <div>
              <strong>Status:</strong> {viewTeacher.status}
            </div>
          </div>
        )}
      </Modal>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Faculty — ${editing.teacherId}` : 'Add Faculty Member'}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Full Name</span>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Dr. Sneha Iyer"
              className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Email</span>
            <input
              type="email"
              required
              disabled={Boolean(editing)}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md disabled:bg-surface-container-low"
            />
          </label>
          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Department</span>
              <input
                type="text"
                required
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Qualification</span>
              <input
                type="text"
                value={form.qualification}
                onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Phone</span>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Status</span>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              >
                <option value="Active">Active</option>
                <option value="On Leave">On Leave</option>
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Assigned Classes (comma separated)</span>
            <input
              type="text"
              value={form.assignedClasses}
              onChange={(e) => setForm({ ...form, assignedClasses: e.target.value })}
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
              disabled={saving}
              className="px-gutter-lg py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-md cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Teacher'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
