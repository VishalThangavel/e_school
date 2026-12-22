import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { downloadProtectedFile, getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Badge from '../components/ui/Badge';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import Modal from '../components/ui/Modal';

export default function TeacherDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [uploadOpen, setUploadOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [gradeTarget, setGradeTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [materialForm, setMaterialForm] = useState({
    title: '',
    subjectCode: 'PHY-101',
    subjectName: 'Physics',
    grade: 'Grade 10',
    type: 'PDF Notes',
    description: '',
    resourceUrl: '',
  });
  const [materialFile, setMaterialFile] = useState(null);

  const [assignmentForm, setAssignmentForm] = useState({
    title: '',
    description: '',
    subjectCode: 'PHY-101',
    subjectName: 'Physics',
    grade: 'Grade 10',
    section: 'A',
    dueDate: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
    maxMarks: 100,
  });

  const [gradeForm, setGradeForm] = useState({ marks: '', feedback: '' });

  const loadDashboard = useCallback(async () => {
    try {
      setError('');
      const res = await api.get('/dashboard/teacher');
      setData(res.data.data);
    } catch (err) {
      setError(getApiError(err, 'Failed to load Teacher Dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(materialForm).forEach(([k, v]) => fd.append(k, v));
      if (materialFile) fd.append('file', materialFile);
      await api.post('/learning', fd);
      showToast('Learning material published', 'success');
      setUploadOpen(false);
      setMaterialFile(null);
      setMaterialForm({
        title: '',
        subjectCode: 'PHY-101',
        subjectName: 'Physics',
        grade: 'Grade 10',
        type: 'PDF Notes',
        description: '',
        resourceUrl: '',
      });
      loadDashboard();
    } catch (err) {
      showToast(getApiError(err, 'Upload failed'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignmentSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/assignments', assignmentForm);
      showToast('Assignment created & students notified', 'success');
      setAssignOpen(false);
      setAssignmentForm({
        ...assignmentForm,
        title: '',
        description: '',
      });
      loadDashboard();
    } catch (err) {
      showToast(getApiError(err, 'Could not create assignment'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGradeSubmit = async (e) => {
    e.preventDefault();
    if (!gradeTarget) return;
    setSubmitting(true);
    try {
      await api.patch(`/assignments/submissions/${gradeTarget._id}/grade`, gradeForm);
      showToast(`Graded ${gradeTarget.studentName}'s submission`, 'success');
      setGradeTarget(null);
      loadDashboard();
    } catch (err) {
      showToast(getApiError(err, 'Failed to save grade'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading faculty workspace..." />;
  if (error) {
    return (
      <div className="card-surface p-gutter-lg text-center">
        <p className="font-body text-body-md text-error mb-gutter-md">{error}</p>
        <button
          type="button"
          onClick={loadDashboard}
          className="px-gutter-md py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-lg cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const { kpis, todaysSchedule, sectionPerformance, evaluationQueue, assignedClasses = [], assignedClassrooms = [] } = data;
  const barColors = ['bg-primary', 'bg-secondary', 'bg-success'];

  return (
    <>
      {/* Quick Teacher Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <p className="font-body text-body-md text-on-surface-variant">
          Good day, {user?.name} · {kpis.todaysClasses} classes scheduled
          {assignedClasses.length > 0 ? ` · Assigned: ${assignedClasses.join(', ')}` : ''}
        </p>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-md bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">upload_file</span>
            <span className="font-label text-label-lg">Upload Materials</span>
          </button>
          <button
            type="button"
            onClick={() => setAssignOpen(true)}
            className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-md bg-primary text-on-primary shadow-sm hover:bg-on-primary-container cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span className="font-label text-label-lg">Create Assignment</span>
          </button>
        </div>
      </div>

      {/* 4 Faculty KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md items-stretch">
        <article className="card-surface p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between">
            <span className="font-label text-label-md text-on-surface-variant">Assigned Students</span>
            <span className="material-symbols-outlined text-primary text-[20px]">groups</span>
          </header>
          <p className="font-headline text-display-lg-mobile lg:text-display-lg text-on-surface tabular-nums">
            {kpis.assignedStudents}
          </p>
          <span className="font-body text-body-sm text-on-surface-variant">Across active sections</span>
        </article>

        <article className="card-surface p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between">
            <span className="font-label text-label-md text-on-surface-variant">Today's Classes</span>
            <span className="material-symbols-outlined text-secondary text-[20px]">schedule</span>
          </header>
          <p className="font-headline text-display-lg-mobile lg:text-display-lg text-on-surface tabular-nums">
            {kpis.todaysClasses}
          </p>
          <span className="font-body text-body-sm text-primary">
            {todaysSchedule[0] ? `Next: ${todaysSchedule[0].grade}-${todaysSchedule[0].section} in ${todaysSchedule[0].roomName}` : 'All sessions complete'}
          </span>
        </article>

        <article className="card-surface p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between">
            <span className="font-label text-label-md text-on-surface-variant">Pending Evaluations</span>
            <span className="material-symbols-outlined text-warning text-[20px]">grading</span>
          </header>
          <p className="font-headline text-display-lg-mobile lg:text-display-lg text-on-surface tabular-nums">
            {kpis.pendingEvaluations}
          </p>
          <span className="font-body text-body-sm text-warning">Submissions awaiting review</span>
        </article>

        <article className="card-surface p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between">
            <span className="font-label text-label-md text-on-surface-variant">Avg Class Attendance</span>
            <span className="material-symbols-outlined text-success text-[20px]">fact_check</span>
          </header>
          <p className="font-headline text-display-lg-mobile lg:text-display-lg text-on-surface tabular-nums">
            {kpis.avgClassAttendance}%
          </p>
          <span className="font-body text-body-sm text-success">Live cohort average</span>
        </article>
      </section>

      {/* Today's Classes + Section Performance */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-stretch">
        <article className="xl:col-span-7 card-surface p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between">
            <h2 className="font-headline text-title-lg text-on-surface">
              Today's Classes & Classroom Management
            </h2>
            <Link to="/automation" className="font-label text-label-md text-secondary hover:underline">
              Room Controls
            </Link>
          </header>
          <div className="flex flex-col gap-gutter-sm">
            {todaysSchedule.slice(0, 4).map((slot, idx) => (
              <div
                key={slot._id}
                className={`p-gutter-md rounded-md border flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm ${
                  idx === 0 ? 'bg-primary-container/40 border-primary/30' : 'border-outline-variant'
                }`}
              >
                <div>
                  <span className="font-mono text-mono-sm text-primary tabular-nums">
                    {slot.startTime} · {slot.roomName}
                  </span>
                  <h3 className="font-label text-label-lg text-on-surface">
                    {slot.grade}-{slot.section} — {slot.title}
                  </h3>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    {slot.notes || slot.subjectName}
                  </p>
                </div>
                {idx === 0 ? (
                  <Link
                    to={`/attendance?grade=${encodeURIComponent(slot.grade)}&section=${slot.section}`}
                    className="px-gutter-md py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-md shrink-0 text-center"
                  >
                    Mark Attendance
                  </Link>
                ) : (
                  <Badge variant="neutral">{slot.status}</Badge>
                )}
              </div>
            ))}
          </div>
        </article>

        <article className="xl:col-span-5 card-surface p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header>
            <h2 className="font-headline text-title-lg text-on-surface">
              Student Performance Analytics
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Average score by assigned section
            </p>
          </header>

          <div className="flex flex-col gap-gutter-md">
            {sectionPerformance.slice(0, 4).map((sec, idx) => (
              <div key={sec.section}>
                <div className="flex justify-between font-label text-label-md mb-1">
                  <span className="text-on-surface">{sec.section}</span>
                  <span className="text-primary tabular-nums">{sec.averageScore}%</span>
                </div>
                <div className="w-full bg-surface-container-low rounded-full h-2.5">
                  <div
                    className={`${barColors[idx % barColors.length]} h-2.5 rounded-full`}
                    style={{ width: `${Math.min(100, sec.averageScore)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="p-gutter-md rounded-md border border-dashed border-primary/50 bg-primary-container/30 flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-primary text-[22px]">cloud_upload</span>
              <div>
                <span className="font-label text-label-md text-on-surface block">
                  Upload Learning Materials
                </span>
                <span className="font-body text-body-sm text-on-surface-variant">
                  PDFs, slides, or recorded lectures
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="px-gutter-md py-1.5 rounded-md bg-surface-container-lowest border border-outline-variant font-label text-label-md text-primary hover:bg-primary-container cursor-pointer"
            >
              Browse
            </button>
          </div>
        </article>
      </section>

      {/* Assigned Smart Classrooms */}
      {assignedClassrooms.length > 0 && (
        <section className="card-surface p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">Assigned Classrooms</h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Rooms authorized for your classes & timetable slots
              </p>
            </div>
            <Link to="/automation" className="font-label text-label-md text-secondary hover:underline">
              Control Devices
            </Link>
          </header>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
            {assignedClassrooms.map((rm) => (
              <div
                key={rm._id}
                className="p-gutter-md rounded-md border border-outline-variant bg-surface-container-low/50 flex items-center justify-between gap-gutter-sm"
              >
                <div>
                  <span className="font-label text-label-lg text-on-surface block">{rm.name}</span>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    {rm.assignedGrade} · {rm.temperature}°C
                  </span>
                </div>
                <Badge variant={rm.status === 'Online' ? 'success' : 'warning'}>{rm.status}</Badge>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Assignment Evaluation Queue */}
      <article className="card-surface overflow-hidden">
        <header className="p-gutter-lg border-b border-outline-variant flex items-center justify-between">
          <div>
            <h2 className="font-headline text-title-lg text-on-surface">
              Assignment Evaluation Queue
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Recent student submissions awaiting review
            </p>
          </div>
          <Link to="/assignments" className="font-label text-label-md text-primary hover:underline">
            All Assignments
          </Link>
        </header>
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
              {evaluationQueue.map((sub) => (
                <tr key={sub._id} className="hover:bg-surface-container-low/60">
                  <td className="px-gutter-lg py-gutter-md font-label text-label-lg text-on-surface">
                    {sub.studentName} ({sub.studentSection})
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface-variant">
                    {sub.assignment?.title || 'Assignment'}
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface-variant tabular-nums">
                    {new Date(sub.submittedAt).toLocaleString()}
                  </td>
                  <td className="px-gutter-lg py-gutter-md">
                    {sub.status === 'Graded' ? (
                      <Badge variant="success">
                        Graded · {sub.marks}/{sub.assignment?.maxMarks || 100}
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
                        setGradeForm({
                          marks: sub.marks ?? '',
                          feedback: sub.feedback || '',
                        });
                      }}
                      className="px-gutter-md py-1.5 rounded-md border border-outline-variant hover:bg-primary-container text-primary font-label text-label-md cursor-pointer"
                    >
                      {sub.status === 'Graded' ? 'Update Grade' : 'Grade'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      {/* Upload Material Modal */}
      <Modal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload Learning Material"
        subtitle="Share PDFs, video lessons, or lab guides with students"
      >
        <form onSubmit={handleUploadSubmit} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Title</span>
            <input
              type="text"
              required
              value={materialForm.title}
              onChange={(e) => setMaterialForm({ ...materialForm, title: e.target.value })}
              placeholder="e.g. Electromagnetic Induction Notes"
              className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Subject Name</span>
              <input
                type="text"
                required
                value={materialForm.subjectName}
                onChange={(e) => setMaterialForm({ ...materialForm, subjectName: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Subject Code</span>
              <input
                type="text"
                required
                value={materialForm.subjectCode}
                onChange={(e) => setMaterialForm({ ...materialForm, subjectCode: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Grade</span>
              <select
                value={materialForm.grade}
                onChange={(e) => setMaterialForm({ ...materialForm, grade: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              >
                <option value="Grade 9">Grade 9</option>
                <option value="Grade 10">Grade 10</option>
                <option value="Grade 11">Grade 11</option>
                <option value="Grade 12">Grade 12</option>
              </select>
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Material Type</span>
              <select
                value={materialForm.type}
                onChange={(e) => setMaterialForm({ ...materialForm, type: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              >
                <option value="PDF Notes">PDF Notes</option>
                <option value="Video Lesson">Video Lesson</option>
                <option value="Lab Guide">Lab Guide</option>
                <option value="Worksheet">Worksheet</option>
                <option value="Slides">Slides</option>
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">External Link (optional)</span>
            <input
              type="url"
              value={materialForm.resourceUrl}
              onChange={(e) => setMaterialForm({ ...materialForm, resourceUrl: e.target.value })}
              placeholder="https://..."
              className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Attach File (optional, max 10MB)</span>
            <input
              type="file"
              onChange={(e) => setMaterialFile(e.target.files?.[0] || null)}
              className="font-body text-body-sm"
            />
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Description</span>
            <textarea
              rows={2}
              value={materialForm.description}
              onChange={(e) => setMaterialForm({ ...materialForm, description: e.target.value })}
              className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
          <div className="flex justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              className="px-gutter-md py-gutter-sm rounded-md border border-outline-variant font-label text-label-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-gutter-lg py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-md cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Publishing...' : 'Publish Material'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Create Assignment Modal */}
      <Modal
        isOpen={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="Create Assignment"
        subtitle="Students in the selected grade will be notified automatically"
      >
        <form onSubmit={handleAssignmentSubmit} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Assignment Title</span>
            <input
              type="text"
              required
              value={assignmentForm.title}
              onChange={(e) => setAssignmentForm({ ...assignmentForm, title: e.target.value })}
              placeholder="e.g. Kirchhoff's Laws Problem Set"
              className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Subject Name</span>
              <input
                type="text"
                required
                value={assignmentForm.subjectName}
                onChange={(e) => setAssignmentForm({ ...assignmentForm, subjectName: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Subject Code</span>
              <input
                type="text"
                required
                value={assignmentForm.subjectCode}
                onChange={(e) => setAssignmentForm({ ...assignmentForm, subjectCode: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
          </div>
          <div className="grid grid-cols-3 gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Grade</span>
              <select
                value={assignmentForm.grade}
                onChange={(e) => setAssignmentForm({ ...assignmentForm, grade: e.target.value })}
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
                value={assignmentForm.section}
                onChange={(e) => setAssignmentForm({ ...assignmentForm, section: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-sm py-gutter-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Max Marks</span>
              <input
                type="number"
                min={1}
                value={assignmentForm.maxMarks}
                onChange={(e) => setAssignmentForm({ ...assignmentForm, maxMarks: Number(e.target.value) })}
                className="rounded-md border border-outline-variant px-gutter-sm py-gutter-sm font-body text-body-md"
              />
            </label>
          </div>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Due Date</span>
            <input
              type="date"
              required
              value={assignmentForm.dueDate}
              onChange={(e) => setAssignmentForm({ ...assignmentForm, dueDate: e.target.value })}
              className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Instructions</span>
            <textarea
              required
              rows={3}
              value={assignmentForm.description}
              onChange={(e) => setAssignmentForm({ ...assignmentForm, description: e.target.value })}
              className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
          <div className="flex justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setAssignOpen(false)}
              className="px-gutter-md py-gutter-sm rounded-md border border-outline-variant font-label text-label-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-gutter-lg py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-md cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Creating...' : 'Create Assignment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Grade Submission Modal */}
      <Modal
        isOpen={Boolean(gradeTarget)}
        onClose={() => setGradeTarget(null)}
        title={`Grade Submission — ${gradeTarget?.studentName || ''}`}
        subtitle={gradeTarget?.assignment?.title}
      >
        {gradeTarget && (
          <form onSubmit={handleGradeSubmit} className="flex flex-col gap-gutter-md">
            <div className="p-gutter-md rounded-md bg-surface-container-low border border-outline-variant">
              <span className="font-label text-label-sm text-on-surface-variant block mb-1">
                Student Response
              </span>
              <p className="font-body text-body-md text-on-surface">{gradeTarget.content}</p>
              {gradeTarget.attachmentUrl && (
                <button
                  type="button"
                  onClick={() =>
                    downloadProtectedFile(gradeTarget.attachmentUrl, gradeTarget.fileName || 'submission')
                  }
                  className="inline-flex items-center gap-1 mt-2 font-label text-label-md text-primary hover:underline cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">attach_file</span>
                  {gradeTarget.fileName || 'View Attachment'}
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
                placeholder="Constructive feedback for the student..."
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
                disabled={submitting}
                className="px-gutter-lg py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-md cursor-pointer"
              >
                {submitting ? 'Saving...' : 'Save Evaluation'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
