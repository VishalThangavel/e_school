import { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api, { getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Badge from '../components/ui/Badge';
import LoadingSpinner from '../components/ui/LoadingSpinner';

export default function AnalyticsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [grade, setGrade] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const isStaff = user?.role === 'admin' || user?.role === 'teacher';

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/analytics', {
        params: {
          grade,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        },
      });
      setData(res.data.data);
    } catch (err) {
      showToast(getApiError(err, 'Failed to load performance analytics'), 'error');
    } finally {
      setLoading(false);
    }
  }, [grade, startDate, endDate, showToast]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleExport = async () => {
    try {
      const res = await api.get('/analytics/export', {
        params: { grade },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'eschool360-performance-report.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast('Analytics CSV exported', 'success');
    } catch (err) {
      showToast(getApiError(err, 'Export failed'), 'error');
    }
  };

  if (loading || !data) return <LoadingSpinner label="Crunching academic & attendance trends..." />;

  const {
    summary,
    assignmentStats,
    monthlyTrends,
    gradeDistribution,
    classroomStats,
    teacherActivity,
    atRiskStudents,
  } = data;

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Filter & Export Strip */}
      <div className="card-surface p-gutter-md flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <select
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            aria-label="Filter analytics by grade"
            className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-sm"
          >
            <option value="All">All Grades</option>
            <option value="Grade 9">Grade 9</option>
            <option value="Grade 10">Grade 10</option>
            <option value="Grade 11">Grade 11</option>
            <option value="Grade 12">Grade 12</option>
          </select>
          <label className="flex items-center gap-gutter-xs font-label text-label-sm text-on-surface-variant">
            <span>From</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-md border border-outline-variant px-gutter-sm py-1.5 font-body text-body-sm"
            />
          </label>
          <label className="flex items-center gap-gutter-xs font-label text-label-sm text-on-surface-variant">
            <span>To</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-md border border-outline-variant px-gutter-sm py-1.5 font-body text-body-sm"
            />
          </label>
          {(grade !== 'All' || startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setGrade('All');
                setStartDate('');
                setEndDate('');
              }}
              className="px-gutter-sm py-1.5 rounded-md border border-outline-variant hover:bg-surface-container-low font-label text-label-sm cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>

        {isStaff && (
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-md cursor-pointer w-fit"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            <span>Export CSV Report</span>
          </button>
        )}
      </div>

      {/* Summary KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md">
        <article className="card-surface p-gutter-lg">
          <span className="font-label text-label-md text-on-surface-variant">Overall Attendance</span>
          <p className="font-headline text-display-lg-mobile text-primary tabular-nums mt-1">
            {summary.overallAttendance}%
          </p>
          <span className="font-body text-body-sm text-outline">
            Across {summary.totalStudents} students
          </span>
        </article>
        <article className="card-surface p-gutter-lg">
          <span className="font-label text-label-md text-on-surface-variant">Overall Academic Avg</span>
          <p className="font-headline text-display-lg-mobile text-secondary tabular-nums mt-1">
            {summary.overallAcademic}%
          </p>
          <span className="font-body text-body-sm text-outline">Real-time cohort score</span>
        </article>
        <article className="card-surface p-gutter-lg">
          <span className="font-label text-label-md text-on-surface-variant">Assignment Completion</span>
          <p className="font-headline text-display-lg-mobile text-success tabular-nums mt-1">
            {assignmentStats?.completionRatePct ?? 0}%
          </p>
          <span className="font-body text-body-sm text-outline tabular-nums">
            {assignmentStats?.gradedCount ?? 0} graded · {assignmentStats?.pendingCount ?? 0} pending
          </span>
        </article>
        <article className="card-surface p-gutter-lg">
          <span className="font-label text-label-md text-on-surface-variant">Support Alerts</span>
          <p className="font-headline text-display-lg-mobile text-warning tabular-nums mt-1">
            {summary.atRiskCount}
          </p>
          <span className="font-body text-body-sm text-outline">
            {summary.smartClassrooms} smart rooms monitored
          </span>
        </article>
      </section>

      {/* Two Charts Row */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-gutter-lg">
        <article className="card-surface p-gutter-lg flex flex-col gap-gutter-md">
          <header>
            <h2 className="font-headline text-title-lg text-on-surface">
              Monthly Attendance & Score Trajectory
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">6-month campus progression</p>
          </header>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: '#64748B', fontSize: 12 }} />
                <YAxis domain={[70, 100]} tick={{ fill: '#64748B', fontSize: 12 }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="attendancePct"
                  name="Attendance %"
                  stroke="#2563EB"
                  fill="#EFF6FF"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="avgScorePct"
                  name="Avg Score %"
                  stroke="#7C3AED"
                  fill="#F5F3FF"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="card-surface p-gutter-lg flex flex-col gap-gutter-md">
          <header>
            <h2 className="font-headline text-title-lg text-on-surface">
              Grade-Wise Academic Comparison
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Average scores & attendance calculated from enrolled students
            </p>
          </header>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={gradeDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="grade" tick={{ fill: '#64748B', fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fill: '#64748B', fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="avgScore" name="Avg Score %" fill="#7C3AED" radius={[6, 6, 0, 0]} maxBarSize={28} />
                <Bar dataKey="avgAttendance" name="Attendance %" fill="#2563EB" radius={[6, 6, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>
      </section>

      {/* Classroom Utilization & Teacher Activity */}
      {isStaff && (
        <section className="grid grid-cols-1 xl:grid-cols-2 gap-gutter-lg">
          <article className="card-surface p-gutter-lg flex flex-col gap-gutter-md">
            <header>
              <h2 className="font-headline text-title-lg text-on-surface">Classroom Utilization</h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Live occupancy percentage across campus classrooms
              </p>
            </header>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={classroomStats || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="roomCode" tick={{ fill: '#64748B', fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#64748B', fontSize: 12 }} />
                  <Tooltip />
                  <Bar
                    dataKey="utilizationPct"
                    name="Utilization %"
                    fill="#15803D"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={32}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </article>

          <article className="card-surface overflow-hidden">
            <header className="p-gutter-lg border-b border-outline-variant">
              <h2 className="font-headline text-title-lg text-on-surface">Faculty Activity</h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Assignments & materials published per teacher
              </p>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-container-low border-b border-outline-variant">
                  <tr>
                    <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                      Teacher
                    </th>
                    <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                      Assignments
                    </th>
                    <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                      Materials
                    </th>
                    <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {(teacherActivity || []).map((t) => (
                    <tr key={t.teacherId}>
                      <td className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface">
                        {t.name}
                        <span className="block font-body text-body-sm text-outline">
                          {t.department}
                        </span>
                      </td>
                      <td className="px-gutter-lg py-gutter-md font-body text-body-md tabular-nums">
                        {t.assignmentsCreated}
                      </td>
                      <td className="px-gutter-lg py-gutter-md font-body text-body-md tabular-nums">
                        {t.materialsUploaded}
                      </td>
                      <td className="px-gutter-lg py-gutter-md">
                        <Badge variant={t.status === 'Active' ? 'success' : 'warning'}>
                          {t.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        </section>
      )}

      {/* Students Needing Support */}
      {isStaff && (
        <article className="card-surface overflow-hidden">
          <header className="p-gutter-lg border-b border-outline-variant flex items-center justify-between">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">
                Students Needing Academic or Attendance Support
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Flagged automatically when attendance &lt; 80% or academic score &lt; 70%
              </p>
            </div>
            <Badge variant={atRiskStudents.length > 0 ? 'warning' : 'success'}>
              {atRiskStudents.length} Flagged
            </Badge>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Student
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Class
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Attendance
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Academic Avg
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {atRiskStudents.map((s) => (
                  <tr key={s._id}>
                    <td className="px-gutter-lg py-gutter-md font-label text-label-lg text-on-surface">
                      {s.name}{' '}
                      <span className="font-mono text-mono-sm text-outline">({s.studentId})</span>
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-body text-body-md">
                      {s.grade}-{s.section}
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-body text-body-md tabular-nums text-warning">
                      {s.attendanceRate}%
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-body text-body-md tabular-nums text-error">
                      {s.averageScore}%
                    </td>
                    <td className="px-gutter-lg py-gutter-md">
                      <Badge variant="error">{s.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      )}
    </div>
  );
}
