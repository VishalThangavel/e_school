import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import Modal from '../components/ui/Modal';

export default function StudentDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitTarget, setSubmitTarget] = useState(null);
  const [submissionText, setSubmissionText] = useState('');
  const [submissionFile, setSubmissionFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      setError('');
      const res = await api.get('/dashboard/student');
      setData(res.data.data);
    } catch (err) {
      setError(getApiError(err, 'Failed to load Student Dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleSubmission = async (e) => {
    e.preventDefault();
    if (!submitTarget) return;
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('content', submissionText);
      if (submissionFile) fd.append('file', submissionFile);
      await api.post(`/assignments/${submitTarget._id}/submit`, fd);
      showToast(`Submitted "${submitTarget.title}"`, 'success');
      setSubmitTarget(null);
      setSubmissionText('');
      setSubmissionFile(null);
      loadDashboard();
    } catch (err) {
      showToast(getApiError(err, 'Failed to submit assignment'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading your student portal..." />;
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

  const {
    student,
    assignedClassrooms = [],
    timetable = [],
    assignments = [],
    subjects = [],
    recentAttendance = [],
    announcements = [],
  } = data;

  if (!student) {
    return (
      <EmptyState
        icon="school"
        title="Student profile pending enrollment"
        description="Your login is active, but no enrolled student profile is linked yet. Contact your campus administrator to complete section enrollment."
      />
    );
  }

  const pendingCount = assignments.filter((a) => !a.submission).length;
  const firstName = (student.name || user?.name || 'Student').split(' ')[0];

  return (
    <>
      {/* Welcome Banner & Key Metrics */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md items-stretch">
        <article className="xl:col-span-6 bg-primary text-on-primary rounded-lg p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
          <div>
            <span className="font-mono text-mono-sm bg-on-primary-container text-on-primary px-2.5 py-1 rounded-full inline-block mb-gutter-sm">
              ID: {student.studentId}
            </span>
            <h2 className="font-headline text-headline-lg text-on-primary">
              Welcome back, {firstName}!
            </h2>
            <p className="font-body text-body-md text-on-primary/95 mt-gutter-xs">
              You have {timetable.length} scheduled session{timetable.length === 1 ? '' : 's'} and{' '}
              {pendingCount} pending assignment{pendingCount === 1 ? '' : 's'}. Keep up your{' '}
              {student.learningStreak || 14}-day learning streak.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <Link
              to="/learning"
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-md bg-surface-container-lowest text-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[18px]">play_circle</span>
              <span>Resume Last Lesson</span>
            </Link>
            <Link
              to="/attendance"
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-md border border-on-primary/40 text-on-primary font-label text-label-lg hover:bg-on-primary/10 transition-colors"
            >
              <span>Attendance History</span>
            </Link>
          </div>
        </article>

        <article className="xl:col-span-3 card-surface p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between">
            <span className="font-label text-label-md text-on-surface-variant">Attendance Rate</span>
            <span className="material-symbols-outlined text-success text-[20px]">fact_check</span>
          </header>
          <p className="font-headline text-display-lg-mobile lg:text-display-lg text-on-surface tabular-nums">
            {student.attendanceRate}%
          </p>
          <div className="w-full bg-surface-container-low rounded-full h-2 overflow-hidden">
            <div
              className="bg-success h-2 rounded-full"
              style={{ width: `${Math.min(100, student.attendanceRate)}%` }}
            />
          </div>
          <span className="font-body text-body-sm text-on-surface-variant">
            {student.grade} · Section {student.section}
          </span>
        </article>

        <article className="xl:col-span-3 card-surface p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between">
            <span className="font-label text-label-md text-on-surface-variant">Academic Average</span>
            <span className="material-symbols-outlined text-secondary text-[20px]">
              workspace_premium
            </span>
          </header>
          <p className="font-headline text-display-lg-mobile lg:text-display-lg text-on-surface tabular-nums">
            {student.averageScore}%
          </p>
          <div className="w-full bg-surface-container-low rounded-full h-2 overflow-hidden">
            <div
              className="bg-secondary h-2 rounded-full"
              style={{ width: `${Math.min(100, student.averageScore)}%` }}
            />
          </div>
          <span className="font-body text-body-sm text-success">Status: {student.status}</span>
        </article>
      </section>

      {/* Today's Timetable + Upcoming Assignments */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-stretch">
        <article className="xl:col-span-7 card-surface p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">Today's Timetable</h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                {student.grade}-{student.section} Schedule
              </p>
            </div>
            <Link to="/timetable" className="font-label text-label-md text-primary hover:underline">
              Full Timetable
            </Link>
          </header>

          <div className="flex flex-col gap-gutter-sm">
            {timetable.length === 0 ? (
              <p className="font-body text-body-sm text-on-surface-variant">No classes scheduled.</p>
            ) : (
              timetable.map((slot, idx) => (
                <div
                  key={slot._id}
                  className={`p-gutter-md rounded-md border flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm ${
                    idx === 0 ? 'bg-primary-container/50 border-primary/30' : 'border-outline-variant'
                  }`}
                >
                  <div className="flex items-center gap-gutter-md">
                    <span className="font-mono text-mono-sm text-primary tabular-nums">{slot.startTime}</span>
                    <div>
                      <h3 className="font-label text-label-lg text-on-surface">{slot.title}</h3>
                      <p className="font-body text-body-sm text-on-surface-variant">
                        {slot.teacherName} · {slot.roomName}
                      </p>
                    </div>
                  </div>
                  <Badge variant={slot.status === 'In Progress' ? 'success' : 'neutral'}>
                    {slot.status}
                  </Badge>
                </div>
              ))
            )}
          </div>
        </article>

        <article className="xl:col-span-5 card-surface p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-title-lg text-on-surface">Assignments & Grades</h2>
            <Link to="/assignments" className="font-label text-label-md text-primary hover:underline">
              {pendingCount} Pending
            </Link>
          </header>
          <div className="flex flex-col gap-gutter-sm">
            {assignments.slice(0, 4).map((a) => {
              const sub = a.submission;
              return (
                <div
                  key={a._id}
                  className="p-gutter-md rounded-md border border-outline-variant flex items-start justify-between gap-gutter-sm"
                >
                  <div>
                    <h3 className="font-label text-label-lg text-on-surface">{a.title}</h3>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      {a.subjectName} · Due {new Date(a.dueDate).toLocaleDateString()}
                    </p>
                    {sub?.feedback && (
                      <p className="font-body text-body-sm text-success mt-1">
                        Feedback: {sub.feedback}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    {sub ? (
                      sub.status === 'Graded' ? (
                        <Badge variant="success">
                          Graded {Math.round((sub.marks / (a.maxMarks || 100)) * 100)}%
                        </Badge>
                      ) : (
                        <Badge variant="primary">Submitted</Badge>
                      )
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSubmitTarget(a);
                          setSubmissionText('');
                        }}
                        className="px-2.5 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-md hover:opacity-90 cursor-pointer"
                      >
                        Submit Now
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      </section>

      {/* Assigned Classrooms + Recent Attendance + Enrolled Subjects + Announcements */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-stretch">
        <article className="xl:col-span-8 card-surface p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">
                Enrolled Subjects & Learning Progress
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Quick access to video lessons, PDF notes, and module progress
              </p>
            </div>
            <Link to="/learning" className="font-label text-label-md text-primary hover:underline">
              Open Library
            </Link>
          </header>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
            {subjects.map((subj, idx) => (
              <Link
                key={subj.subjectCode}
                to={`/learning?subjectCode=${subj.subjectCode}`}
                className="p-gutter-md rounded-md border border-outline-variant hover:border-primary transition-colors flex flex-col justify-between gap-gutter-sm"
              >
                <div>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-sm font-label text-label-sm mb-gutter-xs ${
                      idx % 2 === 0
                        ? 'bg-primary-container text-primary'
                        : 'bg-secondary-container text-secondary'
                    }`}
                  >
                    {subj.subjectCode}
                  </span>
                  <h3 className="font-label text-label-lg text-on-surface">{subj.subjectName}</h3>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    {subj.completedItems} of {subj.totalItems} modules completed
                  </p>
                </div>
                <div>
                  <div className="flex justify-between font-label text-label-md mb-1">
                    <span className="text-on-surface-variant">Progress</span>
                    <span className="text-primary tabular-nums">{subj.progressPct}%</span>
                  </div>
                  <div className="w-full bg-surface-container-low rounded-full h-2">
                    <div
                      className={`h-2 rounded-full ${idx % 2 === 0 ? 'bg-primary' : 'bg-secondary'}`}
                      style={{ width: `${subj.progressPct}%` }}
                    />
                  </div>
                </div>
              </Link>
            ))}
          </div>

          {assignedClassrooms.length > 0 && (
            <div className="pt-gutter-sm border-t border-outline-variant">
              <h3 className="font-label text-label-md text-on-surface-variant mb-gutter-sm">
                Assigned Homeroom & Smart Labs
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                {assignedClassrooms.map((rm) => (
                  <div
                    key={rm._id}
                    className="p-gutter-sm rounded-md bg-surface-container-low flex items-center justify-between"
                  >
                    <div>
                      <span className="font-label text-label-md text-on-surface block">{rm.name}</span>
                      <span className="font-body text-body-sm text-outline">{rm.building}</span>
                    </div>
                    <Badge variant={rm.status === 'Online' ? 'success' : 'warning'}>
                      {rm.temperature}°C
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </article>

        <article className="xl:col-span-4 card-surface p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-title-lg text-on-surface">
              Recent Attendance & Notices
            </h2>
            <Link to="/notifications" className="font-label text-label-md text-primary hover:underline">
              All
            </Link>
          </header>

          {recentAttendance.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {recentAttendance.slice(0, 4).map((att) => (
                <Badge
                  key={att._id}
                  variant={
                    att.status === 'Present' ? 'success' : att.status === 'Late' ? 'warning' : 'error'
                  }
                >
                  {att.date}: {att.status}
                </Badge>
              ))}
            </div>
          )}

          <ul className="flex flex-col gap-gutter-md">
            {announcements.map((ann, idx) => (
              <li key={ann._id} className="p-gutter-md rounded-md bg-surface-container-low flex flex-col gap-1">
                <span
                  className={`font-label text-label-md ${
                    idx % 2 === 0 ? 'text-primary' : 'text-secondary'
                  }`}
                >
                  {ann.title}
                </span>
                <p className="font-body text-body-sm text-on-surface-variant">{ann.message}</p>
              </li>
            ))}
          </ul>
        </article>
      </section>

      {/* Submit Assignment Modal */}
      <Modal
        isOpen={Boolean(submitTarget)}
        onClose={() => setSubmitTarget(null)}
        title={`Submit Assignment — ${submitTarget?.title || ''}`}
        subtitle={`${submitTarget?.subjectName || ''} · Max ${submitTarget?.maxMarks || 100} marks`}
      >
        <form onSubmit={handleSubmission} className="flex flex-col gap-gutter-md">
          <p className="font-body text-body-sm text-on-surface-variant">{submitTarget?.description}</p>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Your Work / Summary</span>
            <textarea
              required
              rows={4}
              value={submissionText}
              onChange={(e) => setSubmissionText(e.target.value)}
              placeholder="Write your solution notes or observations..."
              className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Attach File (optional)</span>
            <input
              type="file"
              onChange={(e) => setSubmissionFile(e.target.files?.[0] || null)}
              className="font-body text-body-sm"
            />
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
              disabled={submitting}
              className="px-gutter-lg py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-md cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Work'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
