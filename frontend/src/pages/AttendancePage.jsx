import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import LoadingSpinner from '../components/ui/LoadingSpinner';

export default function AttendancePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();

  const isStaff = user?.role === 'admin' || user?.role === 'teacher';

  const [activeTab, setActiveTab] = useState('mark');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [grade, setGrade] = useState(searchParams.get('grade') || 'Grade 10');
  const [section, setSection] = useState(searchParams.get('section') || 'A');
  const [subject, setSubject] = useState('Physics');

  const [roster, setRoster] = useState([]);
  const [statusMap, setStatusMap] = useState({});
  const [history, setHistory] = useState([]);
  const [summary, setSummary] = useState({ studentReports: [], classroomReports: [], monthlyStats: [] });
  const [studentHistory, setStudentHistory] = useState([]);
  const [studentInfo, setStudentInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (!isStaff) {
        const [attRes, sumRes] = await Promise.all([
          api.get('/attendance'),
          api.get('/attendance/summary'),
        ]);
        setStudentHistory(attRes.data.data || []);
        setStudentInfo(attRes.data.student || null);
        setSummary(sumRes.data.data || { studentReports: [], classroomReports: [], monthlyStats: [] });
      } else {
        const [studentsRes, sheetRes, recentRes, sumRes] = await Promise.all([
          api.get('/students', { params: { grade, section } }),
          api.get('/attendance', { params: { date, grade, section } }),
          api.get('/attendance'),
          api.get('/attendance/summary'),
        ]);
        const studentsList = studentsRes.data.data || [];
        setRoster(studentsList);
        setHistory(recentRes.data.data || []);
        setSummary(sumRes.data.data || { studentReports: [], classroomReports: [], monthlyStats: [] });

        const matchingSheet = (sheetRes.data.data || []).find((s) => s.subject === subject);
        const nextMap = {};
        studentsList.forEach((st) => {
          const existing = matchingSheet?.records?.find(
            (r) => r.student === st._id || r.studentId === st.studentId
          );
          nextMap[st._id] = existing ? existing.status : 'Present';
        });
        setStatusMap(nextMap);
      }
    } catch (err) {
      showToast(getApiError(err, 'Failed to load attendance data'), 'error');
    } finally {
      setLoading(false);
    }
  }, [isStaff, date, grade, section, subject, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const markAll = (status) => {
    const updated = {};
    roster.forEach((st) => {
      updated[st._id] = status;
    });
    setStatusMap(updated);
  };

  const handleSaveSheet = async () => {
    if (roster.length === 0) return;
    setSaving(true);
    try {
      const records = roster.map((st) => ({
        student: st._id,
        studentId: st.studentId,
        studentName: st.name,
        status: statusMap[st._id] || 'Present',
      }));
      await api.post('/attendance', { date, grade, section, subject, records });
      showToast(`Attendance saved for ${grade}-${section} (${date})`, 'success');
      loadData();
    } catch (err) {
      showToast(getApiError(err, 'Could not save attendance'), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading attendance records..." />;

  if (!isStaff) {
    return (
      <div className="flex flex-col gap-gutter-lg">
        <div className="card-surface p-gutter-lg flex items-center justify-between">
          <div>
            <h2 className="font-headline text-title-lg text-on-surface">My Attendance Summary</h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              {studentInfo
                ? `${studentInfo.grade}-${studentInfo.section} · Student ID ${studentInfo.studentId}`
                : 'No linked student profile'}
            </p>
          </div>
          <div className="text-right">
            <span className="font-headline text-display-lg-mobile text-success tabular-nums">
              {studentInfo?.attendanceRate ?? 0}%
            </span>
            <span className="block font-label text-label-sm text-on-surface-variant">Overall Rate</span>
          </div>
        </div>

        {summary.monthlyStats.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
            {summary.monthlyStats.map((m) => (
              <div key={m.month} className="card-surface p-gutter-md">
                <span className="font-mono text-mono-sm text-outline">{m.month}</span>
                <p className="font-headline text-headline-md text-primary tabular-nums">
                  {m.attendanceRate}%
                </p>
                <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                  {m.present} Present · {m.late} Late · {m.absent} Absent
                </span>
              </div>
            ))}
          </div>
        )}

        {studentHistory.length === 0 ? (
          <EmptyState icon="fact_check" title="No attendance entries recorded yet" />
        ) : (
          <article className="card-surface overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Date
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Subject
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {studentHistory.map((item) => (
                  <tr key={item._id} className="hover:bg-surface-container-low/60">
                    <td className="px-gutter-lg py-gutter-md font-mono text-mono-sm text-on-surface">
                      {item.date}
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface">
                      {item.subject}
                    </td>
                    <td className="px-gutter-lg py-gutter-md">
                      <Badge
                        variant={
                          item.status === 'Present'
                            ? 'success'
                            : item.status === 'Late'
                            ? 'warning'
                            : 'error'
                        }
                      >
                        {item.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </article>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Staff Tabs */}
      <div className="inline-flex p-1 rounded-md bg-surface-container-low border border-outline-variant w-fit">
        {[
          { id: 'mark', label: 'Daily Roll Call' },
          { id: 'history', label: `History (${history.length})` },
          { id: 'reports', label: 'Reports & Monthly Stats' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-gutter-md py-1.5 rounded-sm font-label text-label-md cursor-pointer ${
              activeTab === t.id ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'mark' && (
        <>
          <section className="card-surface p-gutter-md flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-sm"
              />
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-sm"
              >
                <option value="Grade 9">Grade 9</option>
                <option value="Grade 10">Grade 10</option>
                <option value="Grade 11">Grade 11</option>
                <option value="Grade 12">Grade 12</option>
              </select>
              <select
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-sm"
              >
                <option value="A">Section A</option>
                <option value="B">Section B</option>
                <option value="C">Section C</option>
                <option value="D">Section D</option>
              </select>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject"
                className="w-40 rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-gutter-sm">
              <button
                type="button"
                onClick={() => markAll('Present')}
                className="px-gutter-md py-gutter-sm rounded-md border border-outline-variant hover:bg-surface-container-low font-label text-label-md cursor-pointer"
              >
                Mark All Present
              </button>
              <button
                type="button"
                disabled={saving || roster.length === 0}
                onClick={handleSaveSheet}
                className="px-gutter-lg py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-md cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Attendance'}
              </button>
            </div>
          </section>

          {roster.length === 0 ? (
            <EmptyState
              icon="groups"
              title={`No students available in ${grade}-${section}`}
              description="Select one of your assigned grades/sections or enroll students in this section."
            />
          ) : (
            <article className="card-surface overflow-hidden">
              <header className="p-gutter-lg border-b border-outline-variant flex items-center justify-between">
                <div>
                  <h2 className="font-headline text-title-lg text-on-surface">
                    {grade}-{section} Roll Call · {subject}
                  </h2>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    {roster.length} students · Date {date}
                  </p>
                </div>
              </header>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-surface-container-low border-b border-outline-variant">
                    <tr>
                      <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                        Student ID
                      </th>
                      <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                        Student Name
                      </th>
                      <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                        Attendance Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {roster.map((st) => {
                      const current = statusMap[st._id] || 'Present';
                      return (
                        <tr key={st._id} className="hover:bg-surface-container-low/60">
                          <td className="px-gutter-lg py-gutter-md font-mono text-mono-sm text-primary">
                            {st.studentId}
                          </td>
                          <td className="px-gutter-lg py-gutter-md font-label text-label-lg text-on-surface">
                            {st.name}
                          </td>
                          <td className="px-gutter-lg py-gutter-md">
                            <div className="inline-flex gap-gutter-xs">
                              {['Present', 'Late', 'Absent'].map((opt) => (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => setStatusMap((prev) => ({ ...prev, [st._id]: opt }))}
                                  className={`px-3 py-1 rounded-full font-label text-label-md border cursor-pointer transition-colors ${
                                    current === opt
                                      ? opt === 'Present'
                                        ? 'bg-success text-on-success border-success'
                                        : opt === 'Late'
                                        ? 'bg-warning text-on-warning border-warning'
                                        : 'bg-error text-on-error border-error'
                                      : 'bg-surface-container-lowest border-outline-variant text-on-surface-variant'
                                  }`}
                                >
                                  {opt}
                                </button>
                              ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </article>
          )}
        </>
      )}

      {activeTab === 'history' && (
        <article className="card-surface overflow-hidden">
          <header className="p-gutter-lg border-b border-outline-variant">
            <h2 className="font-headline text-title-lg text-on-surface">Attendance Sheet History</h2>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Date
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Class & Subject
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Present / Total
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Marked By
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {history.map((sheet) => {
                  const present = sheet.records.filter((r) => r.status !== 'Absent').length;
                  return (
                    <tr key={sheet._id}>
                      <td className="px-gutter-lg py-gutter-md font-mono text-mono-sm text-on-surface">
                        {sheet.date}
                      </td>
                      <td className="px-gutter-lg py-gutter-md font-label text-label-lg text-on-surface">
                        {sheet.grade}-{sheet.section} · {sheet.subject}
                      </td>
                      <td className="px-gutter-lg py-gutter-md font-body text-body-md tabular-nums">
                        {present} / {sheet.records.length}
                      </td>
                      <td className="px-gutter-lg py-gutter-md font-body text-body-sm text-on-surface-variant">
                        {sheet.markedByName || 'Faculty'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </article>
      )}

      {activeTab === 'reports' && (
        <div className="flex flex-col gap-gutter-lg">
          {/* Monthly Stats */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
            {summary.monthlyStats.map((m) => (
              <article key={m.month} className="card-surface p-gutter-lg">
                <span className="font-mono text-mono-sm text-outline">{m.month}</span>
                <p className="font-headline text-display-lg-mobile text-primary tabular-nums mt-1">
                  {m.attendanceRate}%
                </p>
                <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                  {m.present} Present · {m.late} Late · {m.absent} Absent
                </span>
              </article>
            ))}
          </section>

          {/* Classroom-wise Reports */}
          <article className="card-surface overflow-hidden">
            <header className="p-gutter-lg border-b border-outline-variant">
              <h2 className="font-headline text-title-lg text-on-surface">
                Classroom & Section Attendance Reports
              </h2>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-container-low border-b border-outline-variant">
                  <tr>
                    <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                      Class
                    </th>
                    <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                      Sessions Logged
                    </th>
                    <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                      Present / Late / Absent
                    </th>
                    <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                      Attendance Rate
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {summary.classroomReports.map((c) => (
                    <tr key={c.className}>
                      <td className="px-gutter-lg py-gutter-md font-label text-label-lg text-on-surface">
                        {c.className}
                      </td>
                      <td className="px-gutter-lg py-gutter-md font-body text-body-md tabular-nums">
                        {c.sessions}
                      </td>
                      <td className="px-gutter-lg py-gutter-md font-body text-body-md tabular-nums">
                        {c.present} / {c.late} / {c.absent}
                      </td>
                      <td className="px-gutter-lg py-gutter-md">
                        <Badge variant={c.attendanceRate >= 90 ? 'success' : 'warning'}>
                          {c.attendanceRate}%
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>

          {/* Student-wise Reports */}
          <article className="card-surface overflow-hidden">
            <header className="p-gutter-lg border-b border-outline-variant">
              <h2 className="font-headline text-title-lg text-on-surface">
                Student-Wise Attendance Report
              </h2>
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
                      Present / Total
                    </th>
                    <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                      Rate
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {summary.studentReports.map((s) => (
                    <tr key={s.studentId}>
                      <td className="px-gutter-lg py-gutter-md font-label text-label-lg text-on-surface">
                        {s.studentName}{' '}
                        <span className="font-mono text-mono-sm text-outline">({s.studentId})</span>
                      </td>
                      <td className="px-gutter-lg py-gutter-md font-body text-body-md">
                        {s.className}
                      </td>
                      <td className="px-gutter-lg py-gutter-md font-body text-body-md tabular-nums">
                        {s.present + s.late} / {s.total}
                      </td>
                      <td className="px-gutter-lg py-gutter-md">
                        <Badge variant={s.attendanceRate >= 85 ? 'success' : 'error'}>
                          {s.attendanceRate}%
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        </div>
      )}
    </div>
  );
}
