import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import Modal from '../components/ui/Modal';

export default function StudentsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const [students, setStudents] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [grade, setGrade] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [viewStudent, setViewStudent] = useState(null);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    grade: 'Grade 10',
    section: 'A',
    guardianName: '',
    guardianPhone: '',
    status: 'Optimal',
  });

  const isAdmin = user?.role === 'admin';

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/students', {
        params: {
          grade,
          status: statusFilter,
          search: search || undefined,
          page,
          limit: 10,
        },
      });
      setStudents(res.data.data || []);
      if (res.data.pagination) setPagination(res.data.pagination);
    } catch (err) {
      showToast(getApiError(err, 'Failed to load students'), 'error');
    } finally {
      setLoading(false);
    }
  }, [grade, statusFilter, search, page, showToast]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      email: '',
      grade: 'Grade 10',
      section: 'A',
      guardianName: '',
      guardianPhone: '',
      status: 'Optimal',
    });
    setModalOpen(true);
  };

  const openEdit = (student) => {
    setEditing(student);
    setForm({
      name: student.name,
      email: student.email,
      grade: student.grade,
      section: student.section,
      guardianName: student.guardianName || '',
      guardianPhone: student.guardianPhone || '',
      status: student.status || 'Optimal',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const { name, grade: g, section, guardianName, guardianPhone, status } = form;
        await api.put(`/students/${editing._id}`, {
          name,
          grade: g,
          section,
          guardianName,
          guardianPhone,
          status,
        });
        showToast('Student profile updated', 'success');
      } else {
        await api.post('/students', form);
        showToast('Student enrolled successfully', 'success');
      }
      setModalOpen(false);
      loadStudents();
    } catch (err) {
      showToast(getApiError(err, 'Could not save student'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (student) => {
    try {
      await api.delete(`/students/${student._id}`);
      showToast(`Removed ${student.name}`, 'info');
      loadStudents();
    } catch (err) {
      showToast(getApiError(err, 'Delete failed'), 'error');
    }
  };

  const statusVariant = {
    Optimal: 'success',
    'On Track': 'primary',
    Review: 'warning',
    'At Risk': 'error',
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
            placeholder="Search by name, ID, or email..."
            className="w-64 rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-sm"
          />
          <select
            value={grade}
            onChange={(e) => {
              setGrade(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-sm"
          >
            <option value="All">All Grades</option>
            <option value="Grade 9">Grade 9</option>
            <option value="Grade 10">Grade 10</option>
            <option value="Grade 11">Grade 11</option>
            <option value="Grade 12">Grade 12</option>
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
            <option value="Optimal">Optimal</option>
            <option value="On Track">On Track</option>
            <option value="Review">Review</option>
            <option value="At Risk">At Risk</option>
          </select>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-lg cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">person_add</span>
            <span>Enroll Student</span>
          </button>
        )}
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : students.length === 0 ? (
        <EmptyState
          icon="school"
          title="No students found"
          description="Try clearing your search or grade filter, or enroll a new student."
        />
      ) : (
        <article className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Student ID
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Name & Email
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Class
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Attendance
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Avg Score
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Status
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {students.map((st) => (
                  <tr key={st._id} className="hover:bg-surface-container-low/60">
                    <td className="px-gutter-lg py-gutter-md font-mono text-mono-sm text-primary tabular-nums">
                      {st.studentId}
                    </td>
                    <td className="px-gutter-lg py-gutter-md">
                      <span className="font-label text-label-lg text-on-surface block">{st.name}</span>
                      <span className="font-body text-body-sm text-on-surface-variant">{st.email}</span>
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface">
                      {st.grade}-{st.section}
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface tabular-nums">
                      {st.attendanceRate}%
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface tabular-nums">
                      {st.averageScore}%
                    </td>
                    <td className="px-gutter-lg py-gutter-md">
                      <Badge variant={statusVariant[st.status] || 'neutral'}>{st.status}</Badge>
                    </td>
                    <td className="px-gutter-lg py-gutter-md">
                      <div className="flex items-center gap-gutter-xs">
                        <button
                          type="button"
                          onClick={() => setViewStudent(st)}
                          className="px-2.5 py-1 rounded-sm border border-outline-variant hover:bg-surface-container-low font-label text-label-md cursor-pointer"
                        >
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(st)}
                          className="px-2.5 py-1 rounded-sm border border-outline-variant hover:bg-surface-container-low font-label text-label-md cursor-pointer"
                        >
                          Edit
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDelete(st)}
                            className="px-2.5 py-1 rounded-sm border border-error/30 text-error hover:bg-error-container/40 font-label text-label-md cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Bar */}
          <footer className="px-gutter-lg py-gutter-md border-t border-outline-variant flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
              Showing {students.length} of {pagination.total} students (Page {pagination.page} of{' '}
              {pagination.totalPages})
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
          </footer>
        </article>
      )}

      {/* View Student Details Modal */}
      <Modal
        isOpen={Boolean(viewStudent)}
        onClose={() => setViewStudent(null)}
        title={viewStudent?.name || 'Student Profile'}
        subtitle={`${viewStudent?.studentId || ''} · ${viewStudent?.grade || ''}-${viewStudent?.section || ''}`}
      >
        {viewStudent && (
          <div className="flex flex-col gap-gutter-md">
            <div className="grid grid-cols-2 gap-gutter-md">
              <div className="p-gutter-md rounded-md bg-surface-container-low">
                <span className="font-label text-label-sm text-on-surface-variant block">
                  Attendance Rate
                </span>
                <span className="font-headline text-headline-md text-success tabular-nums">
                  {viewStudent.attendanceRate}%
                </span>
              </div>
              <div className="p-gutter-md rounded-md bg-surface-container-low">
                <span className="font-label text-label-sm text-on-surface-variant block">
                  Academic Average
                </span>
                <span className="font-headline text-headline-md text-primary tabular-nums">
                  {viewStudent.averageScore}%
                </span>
              </div>
            </div>
            <div className="flex flex-col gap-gutter-xs font-body text-body-md">
              <span>
                <strong>Email:</strong> {viewStudent.email}
              </span>
              <span>
                <strong>Guardian:</strong> {viewStudent.guardianName || 'Not specified'}{' '}
                {viewStudent.guardianPhone ? `(${viewStudent.guardianPhone})` : ''}
              </span>
              <span>
                <strong>Enrolled Subjects:</strong>{' '}
                {(viewStudent.enrolledSubjects || []).join(', ') || 'None'}
              </span>
              <span>
                <strong>Learning Streak:</strong> {viewStudent.learningStreak || 0} days
              </span>
            </div>
          </div>
        )}
      </Modal>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Student — ${editing.studentId}` : 'Enroll New Student'}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-gutter-md">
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
          <div className="grid grid-cols-3 gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Grade</span>
              <select
                value={form.grade}
                onChange={(e) => setForm({ ...form, grade: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-sm py-gutter-sm font-body text-body-md"
              >
                <option value="Grade 9">Grade 9</option>
                <option value="Grade 10">Grade 10</option>
                <option value="Grade 11">Grade 11</option>
                <option value="Grade 12">Grade 12</option>
              </select>
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Section</span>
              <input
                type="text"
                required
                value={form.section}
                onChange={(e) => setForm({ ...form, section: e.target.value.toUpperCase() })}
                className="rounded-md border border-outline-variant px-gutter-sm py-gutter-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Status</span>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-sm py-gutter-sm font-body text-body-md"
              >
                <option value="Optimal">Optimal</option>
                <option value="On Track">On Track</option>
                <option value="Review">Review</option>
                <option value="At Risk">At Risk</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Guardian Name</span>
              <input
                type="text"
                value={form.guardianName}
                onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Guardian Phone</span>
              <input
                type="text"
                value={form.guardianPhone}
                onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
          </div>
          <div className="flex justify-end gap-gutter-sm pt-gutter-sm">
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
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Enroll Student'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
