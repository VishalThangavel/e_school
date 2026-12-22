const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const Classroom = require('../models/Classroom');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Attendance = require('../models/Attendance');
const ActivityLog = require('../models/ActivityLog');
const LearningMaterial = require('../models/LearningMaterial');
const PerformanceMetric = require('../models/PerformanceMetric');
const asyncHandler = require('../utils/asyncHandler');

function sanitizeCsvCell(value) {
  const str = String(value ?? '').replace(/"/g, '""');
  // Prevent CSV formula injection in spreadsheet tools
  if (/^[=+\-@\t\r]/.test(str)) {
    return `"'${str}"`;
  }
  return `"${str}"`;
}

// GET /api/analytics?grade=All&startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
exports.getAnalytics = asyncHandler(async (req, res) => {
  const { grade, startDate, endDate } = req.query;

  const studentQuery = {};
  if (grade && grade !== 'All') studentQuery.grade = grade;

  const attendanceQuery = {};
  if (grade && grade !== 'All') attendanceQuery.grade = grade;
  if (startDate || endDate) {
    attendanceQuery.date = {};
    if (startDate) attendanceQuery.date.$gte = startDate;
    if (endDate) attendanceQuery.date.$lte = endDate;
  }

  const assignmentQuery = {};
  if (grade && grade !== 'All') assignmentQuery.grade = grade;

  const dateFilter = {};
  if (startDate || endDate) {
    dateFilter.createdAt = {};
    if (startDate) dateFilter.createdAt.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      dateFilter.createdAt.$lte = end;
    }
  }

  const [
    students,
    teachers,
    classrooms,
    metrics,
    assignments,
    submissions,
    attendanceSheets,
    activities,
    materials,
  ] = await Promise.all([
    Student.find(studentQuery).lean(),
    Teacher.find().lean(),
    Classroom.find().lean(),
    PerformanceMetric.find().sort({ order: 1 }).lean(),
    Assignment.find(assignmentQuery).lean(),
    Submission.find(dateFilter).populate('assignment', 'subjectName maxMarks grade').lean(),
    Attendance.find(attendanceQuery).sort({ date: 1 }).lean(),
    ActivityLog.find(dateFilter).sort({ createdAt: -1 }).lean(),
    LearningMaterial.find(dateFilter).lean(),
  ]);

  const gradeList = grade && grade !== 'All' ? [grade] : ['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'];
  const gradeDistribution = gradeList.map((g) => {
    const group = students.filter((s) => s.grade === g);
    const avgScore =
      group.length > 0
        ? Number((group.reduce((a, s) => a + s.averageScore, 0) / group.length).toFixed(1))
        : 0;
    const avgAtt =
      group.length > 0
        ? Number((group.reduce((a, s) => a + s.attendanceRate, 0) / group.length).toFixed(1))
        : 0;
    return {
      grade: g,
      students: group.length,
      avgScore,
      avgAttendance: avgAtt,
    };
  });

  // Real assignment completion stats
  const scopedAssignmentIds = new Set(assignments.map((a) => a._id.toString()));
  const scopedSubmissions = submissions.filter(
    (s) => s.assignment && scopedAssignmentIds.has(s.assignment._id.toString())
  );
  const gradedCount = scopedSubmissions.filter((s) => s.status === 'Graded').length;
  const pendingCount = scopedSubmissions.filter((s) => s.status === 'Needs Review').length;
  const expectedTotalSubmissions = assignments.length * Math.max(1, students.length);
  const completionRatePct =
    assignments.length > 0 && students.length > 0
      ? Math.min(100, Number(((scopedSubmissions.length / expectedTotalSubmissions) * 100).toFixed(1)))
      : 0;

  // Subject averages from real graded submissions
  const subjectStatsMap = {};
  scopedSubmissions
    .filter((s) => s.status === 'Graded' && s.marks !== null)
    .forEach((sub) => {
      const subj = sub.assignment?.subjectName || 'General';
      const maxM = sub.assignment?.maxMarks || 100;
      const pct = (sub.marks / maxM) * 100;
      if (!subjectStatsMap[subj]) {
        subjectStatsMap[subj] = { subject: subj, total: 0, count: 0 };
      }
      subjectStatsMap[subj].total += pct;
      subjectStatsMap[subj].count += 1;
    });

  const subjectAverages = Object.values(subjectStatsMap).map((item) => ({
    subject: item.subject,
    averageScore: Number((item.total / item.count).toFixed(1)),
    gradedCount: item.count,
  }));

  // Real attendance trends grouped by date from Attendance collection
  const attendanceTrendMap = {};
  attendanceSheets.forEach((sheet) => {
    const key = sheet.date;
    if (!attendanceTrendMap[key]) {
      attendanceTrendMap[key] = { date: key, present: 0, total: 0 };
    }
    (sheet.records || []).forEach((r) => {
      attendanceTrendMap[key].total += 1;
      if (r.status === 'Present' || r.status === 'Late') {
        attendanceTrendMap[key].present += 1;
      }
    });
  });
  const liveAttendanceTrends = Object.values(attendanceTrendMap).map((d) => ({
    date: d.date,
    attendancePct: d.total > 0 ? Number(((d.present / d.total) * 100).toFixed(1)) : 0,
    totalMarked: d.total,
  }));

  // Classroom utilization stats
  const classroomStats = classrooms.map((c) => ({
    roomCode: c.roomCode,
    name: c.name,
    capacity: c.capacity,
    occupancy: c.currentOccupancy,
    utilizationPct: c.capacity > 0 ? Math.round((c.currentOccupancy / c.capacity) * 100) : 0,
    status: c.status,
    temperature: c.temperature,
  }));

  // Teacher activity summary computed from real Assignments, LearningMaterials & ActivityLog
  const teacherActivity = teachers.map((t) => {
    const createdAssignments = assignments.filter((a) => a.teacherName === t.name).length;
    const uploadedMaterials = materials.filter((m) => m.uploaderName === t.name).length;
    const logActions = activities.filter((act) => act.actorName === t.name).length;
    return {
      teacherId: t.teacherId,
      name: t.name,
      department: t.department,
      status: t.status,
      assignmentsCreated: createdAssignments,
      materialsUploaded: uploadedMaterials,
      recentActions: logActions,
    };
  });

  const atRiskStudents = students.filter(
    (s) => s.attendanceRate < 80 || s.averageScore < 70 || s.status === 'At Risk'
  );

  const overallAttendance =
    students.length > 0
      ? Number((students.reduce((a, s) => a + s.attendanceRate, 0) / students.length).toFixed(1))
      : 0;
  const overallAcademic =
    students.length > 0
      ? Number((students.reduce((a, s) => a + s.averageScore, 0) / students.length).toFixed(1))
      : 0;

  res.json({
    success: true,
    data: {
      summary: {
        totalStudents: students.length,
        totalTeachers: teachers.length,
        smartClassrooms: classrooms.filter((c) => c.smartEnabled).length,
        overallAttendance,
        overallAcademic,
        atRiskCount: atRiskStudents.length,
      },
      assignmentStats: {
        totalAssignments: assignments.length,
        totalSubmissions: scopedSubmissions.length,
        gradedCount,
        pendingCount,
        completionRatePct,
      },
      monthlyTrends: metrics,
      liveAttendanceTrends,
      gradeDistribution,
      subjectAverages,
      classroomStats,
      teacherActivity,
      atRiskStudents,
    },
  });
});

// GET /api/analytics/export?grade=All
exports.exportReport = asyncHandler(async (req, res) => {
  const { grade } = req.query;
  const query = {};
  if (grade && grade !== 'All') query.grade = grade;

  const students = await Student.find(query).sort({ grade: 1, section: 1 }).lean();
  const header = 'Student ID,Name,Email,Grade,Section,Attendance %,Average Score %,Status\n';
  const rows = students
    .map((s) =>
      [
        sanitizeCsvCell(s.studentId),
        sanitizeCsvCell(s.name),
        sanitizeCsvCell(s.email),
        sanitizeCsvCell(s.grade),
        sanitizeCsvCell(s.section),
        Number(s.attendanceRate || 0),
        Number(s.averageScore || 0),
        sanitizeCsvCell(s.status),
      ].join(',')
    )
    .join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="eschool360-campus-report.csv"');
  res.send(header + rows);
});
