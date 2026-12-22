import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api, { getApiError } from '../services/api';
import { useToast } from '../context/ToastContext';
import Badge from '../components/ui/Badge';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import Modal from '../components/ui/Modal';

export default function AdminDashboard() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [studentForm, setStudentForm] = useState({
    name: '',
    email: '',
    grade: 'Grade 10',
    section: 'A',
    guardianName: '',
    guardianPhone: '',
  });

  const loadDashboard = useCallback(async () => {
    try {
      setError('');
      const res = await api.get('/dashboard/admin');
      setData(res.data.data);
    } catch (err) {
      setError(getApiError(err, 'Failed to load Admin Dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleExportReport = async () => {
    setExporting(true);
    try {
      const res = await api.get('/analytics/export', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'eschool360-campus-report.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast('Campus report exported as CSV', 'success');
    } catch (err) {
      showToast(getApiError(err, 'Export failed'), 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleEnrollSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/students', studentForm);
      showToast(`Enrolled ${studentForm.name} in ${studentForm.grade}-${studentForm.section}`, 'success');
      setEnrollOpen(false);
      setStudentForm({
        name: '',
        email: '',
        grade: 'Grade 10',
        section: 'A',
        guardianName: '',
        guardianPhone: '',
      });
      loadDashboard();
    } catch (err) {
      showToast(getApiError(err, 'Could not enroll student'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading campus-wide metrics..." />;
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

  const { kpis, academicSummary, deviceSummary, performanceSeries, gradeEnrollment, recentActivities } =
    data;

  const statusVariant = {
    Optimal: 'success',
    'On Track': 'primary',
    Review: 'warning',
    'At Risk': 'error',
  };

  const activityMeta = {
    enrollment: { icon: 'person_add', cls: 'bg-primary-container text-primary' },
    iot: { icon: 'sensors', cls: 'bg-secondary-container text-secondary' },
    attendance: { icon: 'fact_check', cls: 'bg-success-container text-success' },
    academic: { icon: 'campaign', cls: 'bg-warning-container text-warning' },
  };

  return (
    <>
      {/* Top Action Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <p className="font-body text-body-md text-on-surface-variant">
          Campus-wide overview · Academic Session 2026–2027
        </p>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportReport}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-md bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low transition-colors duration-state-change cursor-pointer disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            <span className="font-label text-label-lg">
              {exporting ? 'Exporting...' : 'Export Report'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setEnrollOpen(true)}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-md bg-primary text-on-primary shadow-sm hover:bg-on-primary-container transition-colors duration-state-change cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">person_add</span>
            <span className="font-label text-label-lg">Enroll Student</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <section aria-label="Key campus metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md items-stretch">
        <article className="card-surface p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex items-start justify-between gap-gutter-sm">
            <div>
              <h2 className="font-label text-label-md text-on-surface-variant">Total Students</h2>
              <p className="font-headline text-display-lg-mobile lg:text-display-lg text-on-surface tabular-nums mt-gutter-xs">
                {kpis.totalStudents}
              </p>
            </div>
            <span className="w-10 h-10 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">school</span>
            </span>
          </header>
          <div className="flex items-center gap-gutter-xs">
            <span className="material-symbols-outlined text-success text-[16px]">trending_up</span>
            <span className="font-body text-body-sm text-success">Active across Grades 9–12</span>
          </div>
        </article>

        <article className="card-surface p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex items-start justify-between gap-gutter-sm">
            <div>
              <h2 className="font-label text-label-md text-on-surface-variant">Total Teachers</h2>
              <p className="font-headline text-display-lg-mobile lg:text-display-lg text-on-surface tabular-nums mt-gutter-xs">
                {kpis.totalTeachers}
              </p>
            </div>
            <span className="w-10 h-10 rounded-md bg-secondary-container text-secondary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">co_present</span>
            </span>
          </header>
          <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {kpis.activeTeachers} active today · {kpis.onLeaveTeachers} on leave
          </span>
        </article>

        <article className="card-surface p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex items-start justify-between gap-gutter-sm">
            <div>
              <h2 className="font-label text-label-md text-on-surface-variant">Total Classrooms</h2>
              <p className="font-headline text-display-lg-mobile lg:text-display-lg text-on-surface tabular-nums mt-gutter-xs">
                {kpis.totalClassrooms}
              </p>
            </div>
            <span className="w-10 h-10 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">meeting_room</span>
            </span>
          </header>
          <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {kpis.smartRooms} smart · {kpis.roomsInSession} active · {kpis.classroomUtilization ?? 0}% utilized
          </span>
        </article>

        <article className="card-surface p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex items-start justify-between gap-gutter-sm">
            <div>
              <h2 className="font-label text-label-md text-on-surface-variant">Attendance Overview</h2>
              <p className="font-headline text-display-lg-mobile lg:text-display-lg text-on-surface tabular-nums mt-gutter-xs">
                {kpis.attendanceRate}%
              </p>
            </div>
            <span className="w-10 h-10 rounded-md bg-success-container text-success flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">fact_check</span>
            </span>
          </header>
          <div className="w-full bg-surface-container-low rounded-full h-2 overflow-hidden">
            <div
              className="bg-success h-2 rounded-full transition-all"
              style={{ width: `${Math.min(100, kpis.attendanceRate)}%` }}
            />
          </div>
        </article>
      </section>

      {/* Charts & Classroom Device Status */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-stretch">
        <article className="xl:col-span-8 card-surface p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">
                Attendance & Academic Performance
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Monthly comparison across Grades 9–12 (2026)
              </p>
            </div>
            <div className="flex items-center gap-gutter-md">
              <span className="inline-flex items-center gap-gutter-xs font-label text-label-md text-on-surface-variant">
                <span className="w-3 h-3 rounded-sm bg-primary" /> Attendance %
              </span>
              <span className="inline-flex items-center gap-gutter-xs font-label text-label-md text-on-surface-variant">
                <span className="w-3 h-3 rounded-sm bg-secondary" /> Avg Score %
              </span>
            </div>
          </header>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={performanceSeries} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: '#475569', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis domain={[60, 100]} tick={{ fill: '#475569', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #E2E8F0',
                    backgroundColor: '#FFFFFF',
                  }}
                />
                <Bar dataKey="attendancePct" name="Attendance %" fill="#2563EB" radius={[6, 6, 0, 0]} maxBarSize={24} />
                <Bar dataKey="avgScorePct" name="Avg Score %" fill="#7C3AED" radius={[6, 6, 0, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md pt-gutter-xs">
            <div className="p-gutter-md rounded-md bg-surface-container-low">
              <span className="font-label text-label-md text-on-surface-variant block">
                Overall Academic Avg
              </span>
              <span className="font-headline text-headline-md text-on-surface tabular-nums">
                {academicSummary.overallAvg}%
              </span>
            </div>
            <div className="p-gutter-md rounded-md bg-surface-container-low">
              <span className="font-label text-label-md text-on-surface-variant block">
                Top Performing Dept
              </span>
              <span className="font-headline text-headline-md text-primary">
                {academicSummary.topDepartment}
              </span>
            </div>
            <div className="p-gutter-md rounded-md bg-surface-container-low">
              <span className="font-label text-label-md text-on-surface-variant block">Pass Rate</span>
              <span className="font-headline text-headline-md text-success tabular-nums">
                {academicSummary.passRate}%
              </span>
            </div>
          </div>
        </article>

        {/* Classroom Device Status */}
        <article className="xl:col-span-4 card-surface p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">Classroom Device Status</h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Live IoT health across {deviceSummary.totalRooms} smart rooms
              </p>
            </div>
            <Link to="/automation" className="font-label text-label-md text-primary hover:underline">
              Manage
            </Link>
          </header>

          <div className="flex flex-col gap-gutter-sm">
            <div className="p-gutter-md rounded-md border border-outline-variant flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <span className="w-9 h-9 rounded-md bg-secondary-container text-secondary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]">tv</span>
                </span>
                <div>
                  <span className="font-label text-label-lg text-on-surface block">Smart Boards</span>
                  <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                    {deviceSummary.boardsOnline} / {deviceSummary.totalRooms} Online
                  </span>
                </div>
              </div>
              <Badge variant="success">
                {deviceSummary.totalRooms > 0
                  ? Math.round((deviceSummary.boardsOnline / deviceSummary.totalRooms) * 100)
                  : 0}
                %
              </Badge>
            </div>

            <div className="p-gutter-md rounded-md border border-outline-variant flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <span className="w-9 h-9 rounded-md bg-primary-container text-primary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]">videocam</span>
                </span>
                <div>
                  <span className="font-label text-label-lg text-on-surface block">4K Projectors</span>
                  <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                    {deviceSummary.projectorsActive} Active · {deviceSummary.projectorsStandby} Standby
                  </span>
                </div>
              </div>
              <Badge variant="success">Healthy</Badge>
            </div>

            <div className="p-gutter-md rounded-md border border-outline-variant flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm min-w-0">
                <span className="w-9 h-9 rounded-md bg-warning-container text-warning flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[18px]">thermostat</span>
                </span>
                <div className="min-w-0">
                  <span className="font-label text-label-lg text-on-surface block">HVAC & Lighting</span>
                  <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                    Avg {deviceSummary.avgTemp}°C · {deviceSummary.alerts} Alert
                    {deviceSummary.alerts === 1 ? '' : 's'}
                  </span>
                </div>
              </div>
              <Badge variant={deviceSummary.alerts > 0 ? 'warning' : 'success'}>
                {deviceSummary.alerts > 0 ? `${deviceSummary.alerts} Alerts` : 'Optimal'}
              </Badge>
            </div>
          </div>

          <Link
            to="/automation"
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-md bg-secondary text-on-secondary font-label text-label-lg hover:bg-on-secondary-container transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]">sensors</span>
            <span>Open Smart Classroom Hub</span>
          </Link>
        </article>
      </section>

      {/* Bottom Row: Enrollment Stats & Recent Activities */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-stretch">
        <article className="xl:col-span-7 card-surface overflow-hidden flex flex-col">
          <header className="p-gutter-lg border-b border-outline-variant flex items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">
                Student Enrollment Statistics
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Capacity & attendance breakdown by grade level
              </p>
            </div>
            <Link to="/students" className="font-label text-label-md text-primary hover:underline">
              View All
            </Link>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Grade Level
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Enrolled
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Attendance
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {gradeEnrollment.map((row) => (
                  <tr key={row.grade} className="hover:bg-surface-container-low/60">
                    <td className="px-gutter-lg py-gutter-md font-label text-label-lg text-on-surface">
                      {row.grade}
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface tabular-nums">
                      {row.enrolled} / {row.capacity}
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface tabular-nums">
                      {row.attendanceRate}%
                    </td>
                    <td className="px-gutter-lg py-gutter-md">
                      <Badge variant={statusVariant[row.status] || 'neutral'}>{row.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="xl:col-span-5 card-surface p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-title-lg text-on-surface">Recent Activities</h2>
            <span className="font-label text-label-md text-outline">Live Feed</span>
          </header>
          <ul className="flex flex-col gap-gutter-md">
            {recentActivities.map((act) => {
              const meta = activityMeta[act.category] || activityMeta.academic;
              return (
                <li key={act._id} className="flex items-start gap-gutter-sm">
                  <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${meta.cls}`}
                  >
                    <span className="material-symbols-outlined text-[16px]">{meta.icon}</span>
                  </span>
                  <div>
                    <p className="font-body text-body-md text-on-surface">{act.action}</p>
                    <span className="font-body text-body-sm text-outline">
                      {act.actorName} · {new Date(act.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </article>
      </section>

      {/* Enroll Student Modal */}
      <Modal
        isOpen={enrollOpen}
        onClose={() => setEnrollOpen(false)}
        title="Enroll New Student"
        subtitle="Creates a MongoDB student record and portal account (default password: Password@123)"
      >
        <form onSubmit={handleEnrollSubmit} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Full Name</span>
            <input
              type="text"
              required
              value={studentForm.name}
              onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })}
              placeholder="e.g. Riya Kapoor"
              className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Student Email</span>
            <input
              type="email"
              required
              value={studentForm.email}
              onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })}
              placeholder="riya.kapoor@eschool360.edu"
              className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Grade</span>
              <select
                value={studentForm.grade}
                onChange={(e) => setStudentForm({ ...studentForm, grade: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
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
                value={studentForm.section}
                onChange={(e) => setStudentForm({ ...studentForm, section: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              >
                <option value="A">A</option>
                <option value="B">B</option>
                <option value="C">C</option>
                <option value="D">D</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Guardian Name</span>
              <input
                type="text"
                value={studentForm.guardianName}
                onChange={(e) => setStudentForm({ ...studentForm, guardianName: e.target.value })}
                placeholder="Parent / Guardian"
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Guardian Phone</span>
              <input
                type="text"
                value={studentForm.guardianPhone}
                onChange={(e) => setStudentForm({ ...studentForm, guardianPhone: e.target.value })}
                placeholder="+91 98..."
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
          </div>
          <div className="flex justify-end gap-gutter-sm pt-gutter-sm">
            <button
              type="button"
              onClick={() => setEnrollOpen(false)}
              className="px-gutter-md py-gutter-sm rounded-md border border-outline-variant font-label text-label-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-gutter-lg py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-md cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Enrolling...' : 'Enroll Student'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
