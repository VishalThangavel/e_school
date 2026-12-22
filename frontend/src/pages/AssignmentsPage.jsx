import { useCallback, useEffect, useState } from 'react';
import api, { downloadProtectedFile, getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import Modal from '../components/ui/Modal';

export default function AssignmentsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isStaff = user?.role === 'admin' || user?.role === 'teacher';

  const [tab, setTab] = useState('assignments');
  const [assignments, setAssignments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [historyTarget, setHistoryTarget] = useState(null);
  const [historyList, setHistoryList] = useState([]);
  const [submitTarget, setSubmitTarget] = useState(null);
  const [gradeTarget, setGradeTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const [assignForm, setAssignForm] = useState({
    title: '',
    description: '',
    subjectName: 'Physics',
    subjectCode: 'PHY-101',
    grade: 'Grade 10',
    section: 'A',
    dueDate: new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10),
    maxMarks: 100,
    status: 'Active',
  });

  const [subText, setSubText] = useState('');
  const [subFile, setSubFile] = useState(null);
  const [gradeForm, setGradeForm] = useState({ marks: '', feedback: '' });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const assignRes = await api.get('/assignments');
      setAssignments(assignRes.data.data || []);
      if (isStaff) {
        const subRes = await api.get('/assignments/submissions/all');
        setSubmissions(subRes.data.data || []);
      }
    } catch (err) {
      showToast(getApiError(err, 'Failed to load assignments'), 'error');
    } finally {
      setLoading(false);
    }
  }, [isStaff, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setAssignForm({
      title: '',
      description: '',
      subjectName: 'Physics',
      subjectCode: 'PHY-101',
      grade: 'Grade 10',
      section: 'A',
      dueDate: new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10),
      maxMarks: 100,
      status: 'Active',
    });
    setModalOpen(true);
  };

  const openEdit = (a) => {
    setEditing(a);
    setAssignForm({
      title: a.title,
      description: a.description,
      subjectName: a.subjectName,
      subjectCode: a.subjectCode,
      grade: a.grade,
      section: a.section,
      dueDate: new Date(a.dueDate).toISOString().slice(0, 10),
      maxMarks: a.maxMarks,
      status: a.status || 'Active',
    });
    setModalOpen(true);
  };

  const openHistory = async (a) => {
    setHistoryTarget(a);
    try {
      const res = await api.get(`/assignments/${a._id}/submissions`);
      setHistoryList(res.data.data || []);
    } catch (err) {
      showToast(getApiError(err, 'Failed to load submission history'), 'error');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/assignments/${editing._id}`, assignForm);
        showToast('Assignment updated', 'success');
      } else {
        await api.post('/assignments', assignForm);
        showToast('Assignment created', 'success');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(getApiError(err, 'Failed to save assignment'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStudentSubmit = async (e) => {
    e.preventDefault();
    if (!submitTarget) return;
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('content', subText);
      if (subFile) fd.append('file', subFile);
      await api.post(`/assignments/${submitTarget._id}/submit`, fd);
      showToast('Assignment submitted', 'success');
      setSubmitTarget(null);
      setSubText('');
      setSubFile(null);
      loadData();
    } catch (err) {
      showToast(getApiError(err, 'Submission failed'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleGrade = async (e) => {
    e.preventDefault();
    if (!gradeTarget) return;
    setSaving(true);
    try {
      await api.patch(`/assignments/submissions/${gradeTarget._id}/grade`, gradeForm);
      showToast('Evaluation saved', 'success');
      setGradeTarget(null);
      loadData();
    } catch (err) {
      showToast(getApiError(err, 'Could not save marks'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/assignments/${id}`);
      showToast('Assignment deleted', 'info');
      loadData();
    } catch (err) {
      showToast(getApiError(err, 'Delete failed'), 'error');
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        {isStaff ? (
          <div className="inline-flex p-1 rounded-md bg-surface-container-low border border-outline-variant">
            <button
              type="button"
              onClick={() => setTab('assignments')}
              className={`px-gutter-md py-1.5 rounded-sm font-label text-label-md cursor-pointer ${
                tab === 'assignments' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
              }`}
            >
              Assignments ({assignments.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('submissions')}
              className={`px-gutter-md py-1.5 rounded-sm font-label text-label-md cursor-pointer ${
                tab === 'submissions' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
              }`}
            >
              Submissions Queue ({submissions.length})
            </button>
          </div>
        ) : (
          <p className="font-body text-body-md text-on-surface-variant">
            View coursework deadlines, submit work online, and review graded feedback.
          </p>
        )}

        {isStaff && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-md cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span>Create Assignment</span>
          </button>
        )}
      </div>

      {tab === 'assignments' ? (
        assignments.length === 0 ? (
          <EmptyState icon="assignment" title="No assignments posted yet" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            {assignments.map((a) => {
              const sub = a.submission;
              return (
                <article key={a._id} className="card-surface p-gutter-lg flex flex-col justify-between gap-gutter-md">
                  <div className="flex flex-col gap-gutter-sm">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <Badge variant="primary">
                        {a.subjectCode} · {a.grade}-{a.section}
                      </Badge>
                      <span className="font-mono text-mono-sm text-outline tabular-nums">
                        Max {a.maxMarks} pts · {a.status}
                      </span>
                    </div>
                    <h2 className="font-headline text-title-md text-on-surface">{a.title}</h2>
                    <p className="font-body text-body-sm text-on-surface-variant">{a.description}</p>
                    {sub?.feedback && (
                      <div className="p-gutter-sm rounded-md bg-success-container/50 text-on-success-container font-body text-body-sm">
                        <strong>Feedback:</strong> {sub.feedback}
                      </div>
                    )}
                  </div>

                  <div className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between gap-gutter-sm flex-wrap">
                    <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                      Due {new Date(a.dueDate).toLocaleDateString()} · {a.teacherName}
                    </span>
                    {isStaff ? (
                      <div className="flex items-center gap-gutter-xs">
                        <button
                          type="button"
                          onClick={() => openHistory(a)}
                          className="px-2.5 py-1 rounded-sm border border-outline-variant hover:bg-surface-container-low font-label text-label-sm cursor-pointer"
                        >
                          {a.submissionStats?.total || 0} Submissions
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(a)}
                          className="p-1 text-on-surface-variant hover:bg-surface-container-low rounded-sm cursor-pointer"
                          aria-label="Edit assignment"
                        >
                          <span className="material-symbols-outlined text-[18px]">edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(a._id)}
                          className="p-1 text-error hover:bg-error-container/40 rounded-sm cursor-pointer"
                          aria-label="Delete assignment"
                        >
                          <span className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      </div>
                    ) : sub ? (
                      <div className="flex items-center gap-gutter-xs">
                        {sub.status === 'Graded' ? (
                          <Badge variant="success">
                            Graded · {sub.marks}/{a.maxMarks}
                          </Badge>
                        ) : (
                          <Badge variant="primary">Submitted · Awaiting Grade</Badge>
                        )}
                        <button
                          type="button"
                          onClick={() => openHistory(a)}
                          className="px-2 py-1 rounded-sm border border-outline-variant font-label text-label-sm cursor-pointer"
                        >
                          Details
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSubmitTarget(a);
                          setSubText('');
                        }}
                        className="px-gutter-md py-1.5 rounded-md bg-primary text-on-primary font-label text-label-md cursor-pointer"
                      >
                        Submit Work
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : (
        <article className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Student
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Assignment
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Submitted
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Status
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {submissions.map((sub) => (
                  <tr key={sub._id} className="hover:bg-surface-container-low/60">
                    <td className="px-gutter-lg py-gutter-md font-label text-label-lg text-on-surface">
                      {sub.studentName} ({sub.studentSection})
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface-variant">
                      {sub.assignment?.title}
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-body text-body-sm tabular-nums text-on-surface-variant">
                      {new Date(sub.submittedAt).toLocaleString()}
                    </td>
                    <td className="px-gutter-lg py-gutter-md">
                      {sub.status === 'Graded' ? (
                        <Badge variant="success">
                          {sub.marks}/{sub.assignment?.maxMarks || 100}
                        </Badge>
                      ) : (
                        <Badge variant="warning">Needs Review</Badge>
                      )}
                    </td>
                    <td className="px-gutter-lg py-gutter-md">
                      <button
                        type="button"
                        onClick={() => {
                          setGradeTarget(sub);
                          setGradeForm({ marks: sub.marks ?? '', feedback: sub.feedback || '' });
                        }}
                        className="px-gutter-md py-1.5 rounded-md border border-outline-variant text-primary hover:bg-primary-container font-label text-label-md cursor-pointer"
                      >
                        {sub.status === 'Graded' ? 'Edit Grade' : 'Evaluate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      )}

      {/* Submission History Modal */}
      <Modal
        isOpen={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        title={`Submission History — ${historyTarget?.title || ''}`}
      >
        {historyList.length === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant">No submissions recorded yet.</p>
        ) : (
          <div className="flex flex-col gap-gutter-sm">
            {historyList.map((s) => (
              <div
                key={s._id}
                className="p-gutter-md rounded-md border border-outline-variant bg-surface-container-low/50 flex flex-col gap-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-md text-on-surface">
                    {s.studentName} ({s.studentSection})
                  </span>
                  <Badge variant={s.status === 'Graded' ? 'success' : 'warning'}>
                    {s.status === 'Graded' ? `Graded ${s.marks}` : s.status}
                  </Badge>
                </div>
                <p className="font-body text-body-sm text-on-surface-variant">{s.content}</p>
                {s.attachmentUrl && (
                  <button
                    type="button"
                    onClick={() => downloadProtectedFile(s.attachmentUrl, s.fileName || 'submission')}
                    className="self-start inline-flex items-center gap-1 font-label text-label-sm text-primary hover:underline cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">attach_file</span>
                    {s.fileName || 'Download Attachment'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Create / Edit Assignment Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Assignment' : 'Create Assignment'}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Title</span>
            <input
              type="text"
              required
              value={assignForm.title}
              onChange={(e) => setAssignForm({ ...assignForm, title: e.target.value })}
              className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Subject Name</span>
              <input
                type="text"
                required
                value={assignForm.subjectName}
                onChange={(e) => setAssignForm({ ...assignForm, subjectName: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Subject Code</span>
              <input
                type="text"
                required
                value={assignForm.subjectCode}
                onChange={(e) => setAssignForm({ ...assignForm, subjectCode: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
          </div>
          <div className="grid grid-cols-3 gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Grade</span>
              <select
                value={assignForm.grade}
                onChange={(e) => setAssignForm({ ...assignForm, grade: e.target.value })}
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
                value={assignForm.section}
                onChange={(e) => setAssignForm({ ...assignForm, section: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-sm py-gutter-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Max Marks</span>
              <input
                type="number"
                min={1}
                value={assignForm.maxMarks}
                onChange={(e) => setAssignForm({ ...assignForm, maxMarks: Number(e.target.value) })}
                className="rounded-md border border-outline-variant px-gutter-sm py-gutter-sm font-body text-body-md"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Due Date</span>
              <input
                type="date"
                required
                value={assignForm.dueDate}
                onChange={(e) => setAssignForm({ ...assignForm, dueDate: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Status</span>
              <select
                value={assignForm.status}
                onChange={(e) => setAssignForm({ ...assignForm, status: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              >
                <option value="Active">Active</option>
                <option value="Closed">Closed</option>
                <option value="Draft">Draft</option>
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Description</span>
            <textarea
              required
              rows={3}
              value={assignForm.description}
              onChange={(e) => setAssignForm({ ...assignForm, description: e.target.value })}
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
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Assignment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Submit Assignment Modal */}
      <Modal
        isOpen={Boolean(submitTarget)}
        onClose={() => setSubmitTarget(null)}
        title={`Submit — ${submitTarget?.title || ''}`}
      >
        <form onSubmit={handleStudentSubmit} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Solution Summary / Notes</span>
            <textarea
              required
              rows={4}
              value={subText}
              onChange={(e) => setSubText(e.target.value)}
              className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Upload Attachment (optional)</span>
            <input type="file" onChange={(e) => setSubFile(e.target.files?.[0] || null)} />
          </label>
          <div className="flex justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setSubmitTarget(null)}
              className="px-gutter-md py-gutter-sm rounded-md border border-outline-variant font-label text-label-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-gutter-lg py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-md cursor-pointer"
            >
              {saving ? 'Submitting...' : 'Submit Assignment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Grade Modal */}
      <Modal
        isOpen={Boolean(gradeTarget)}
        onClose={() => setGradeTarget(null)}
        title={`Evaluate — ${gradeTarget?.studentName || ''}`}
      >
        {gradeTarget && (
          <form onSubmit={handleGrade} className="flex flex-col gap-gutter-md">
            <div className="p-gutter-md rounded-md bg-surface-container-low border border-outline-variant flex flex-col gap-2">
              <p className="font-body text-body-md text-on-surface">{gradeTarget.content}</p>
              {gradeTarget.attachmentUrl && (
                <button
                  type="button"
                  onClick={() =>
                    downloadProtectedFile(gradeTarget.attachmentUrl, gradeTarget.fileName || 'submission')
                  }
                  className="self-start inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">attach_file</span>
                  {gradeTarget.fileName || 'Download Attachment'}
                </button>
              )}
            </div>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">
                Marks (out of {gradeTarget.assignment?.maxMarks || 100})
              </span>
              <input
                type="number"
                required
                min={0}
                max={gradeTarget.assignment?.maxMarks || 100}
                value={gradeForm.marks}
                onChange={(e) => setGradeForm({ ...gradeForm, marks: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Feedback</span>
              <textarea
                rows={3}
                value={gradeForm.feedback}
                onChange={(e) => setGradeForm({ ...gradeForm, feedback: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
            <div className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setGradeTarget(null)}
                className="px-gutter-md py-gutter-sm rounded-md border border-outline-variant font-label text-label-md cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-gutter-lg py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-md cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Grade'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
