const Attendance = require('../models/Attendance');
const Student = require('../models/Student');
const ActivityLog = require('../models/ActivityLog');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { getTeacherScope, isClassInScope } = require('../utils/scopeHelper');

// GET /api/attendance?date=YYYY-MM-DD&grade=Grade 10&section=A
exports.getAttendance = asyncHandler(async (req, res) => {
  const { date, grade, section } = req.query;
  const query = {};
  if (date) query.date = date;
  if (grade && grade !== 'All') query.grade = grade;
  if (section && section !== 'All') query.section = section.toUpperCase();

  if (req.user.role === 'student') {
    const student = await Student.findOne({
      $or: [{ user: req.user._id }, { email: req.user.email }],
    }).lean();

    if (!student) {
      return res.json({ success: true, data: [], student: null });
    }

    const sheets = await Attendance.find({
      grade: student.grade,
      section: student.section,
      ...(date ? { date } : {}),
    })
      .sort({ date: -1 })
      .lean();

    const studentHistory = [];
    sheets.forEach((sheet) => {
      const rec = sheet.records.find(
        (r) =>
          r.student.toString() === student._id.toString() ||
          r.studentId === student.studentId
      );
      if (rec) {
        studentHistory.push({
          _id: `${sheet._id}-${rec.student}`,
          date: sheet.date,
          grade: sheet.grade,
          section: sheet.section,
          subject: sheet.subject,
          status: rec.status,
          remarks: rec.remarks,
        });
      }
    });
    return res.json({ success: true, data: studentHistory, student });
  }

  if (req.user.role === 'teacher') {
    const scope = await getTeacherScope(req.user);
    if (scope.parsedClasses.length > 0 && !grade && !section) {
      query.$or = scope.parsedClasses.map((c) => ({ grade: c.grade, section: c.section }));
    }
  }

  const sheets = await Attendance.find(query).sort({ date: -1, createdAt: -1 }).lean();
  res.json({ success: true, count: sheets.length, data: sheets });
});

// GET /api/attendance/summary
exports.getAttendanceSummary = asyncHandler(async (req, res) => {
  const { grade, startDate, endDate } = req.query;
  const query = {};
  if (grade && grade !== 'All') query.grade = grade;
  if (startDate || endDate) {
    query.date = {};
    if (startDate) query.date.$gte = startDate;
    if (endDate) query.date.$lte = endDate;
  }

  if (req.user.role === 'student') {
    const student = await Student.findOne({
      $or: [{ user: req.user._id }, { email: req.user.email }],
    }).lean();
    if (!student) {
      return res.json({
        success: true,
        data: { studentReports: [], classroomReports: [], monthlyStats: [] },
      });
    }
    query.grade = student.grade;
    query.section = student.section;
  } else if (req.user.role === 'teacher') {
    const scope = await getTeacherScope(req.user);
    if (scope.parsedClasses.length > 0) {
      query.$or = scope.parsedClasses.map((c) => ({ grade: c.grade, section: c.section }));
    }
  }

  const sheets = await Attendance.find(query).sort({ date: 1 }).lean();

  const studentStats = {};
  const classStats = {};
  const monthStats = {};

  sheets.forEach((sheet) => {
    const classKey = `${sheet.grade}-${sheet.section}`;
    if (!classStats[classKey]) {
      classStats[classKey] = { className: classKey, present: 0, late: 0, absent: 0, total: 0, sessions: 0 };
    }
    classStats[classKey].sessions += 1;

    const monthKey = (sheet.date || '').slice(0, 7) || 'Unknown';
    if (!monthStats[monthKey]) {
      monthStats[monthKey] = { month: monthKey, present: 0, late: 0, absent: 0, total: 0 };
    }

    (sheet.records || []).forEach((rec) => {
      const stKey = rec.studentId || rec.student.toString();
      if (!studentStats[stKey]) {
        studentStats[stKey] = {
          studentId: rec.studentId,
          studentName: rec.studentName,
          className: classKey,
          present: 0,
          late: 0,
          absent: 0,
          total: 0,
        };
      }
      studentStats[stKey].total += 1;
      classStats[classKey].total += 1;
      monthStats[monthKey].total += 1;

      if (rec.status === 'Present') {
        studentStats[stKey].present += 1;
        classStats[classKey].present += 1;
        monthStats[monthKey].present += 1;
      } else if (rec.status === 'Late') {
        studentStats[stKey].late += 1;
        classStats[classKey].late += 1;
        monthStats[monthKey].late += 1;
      } else {
        studentStats[stKey].absent += 1;
        classStats[classKey].absent += 1;
        monthStats[monthKey].absent += 1;
      }
    });
  });

  const calcRate = (p, l, t) => (t > 0 ? Number((((p + l) / t) * 100).toFixed(1)) : 0);

  const studentReports = Object.values(studentStats).map((s) => ({
    ...s,
    attendanceRate: calcRate(s.present, s.late, s.total),
  }));

  const classroomReports = Object.values(classStats).map((c) => ({
    ...c,
    attendanceRate: calcRate(c.present, c.late, c.total),
  }));

  const monthlyStats = Object.values(monthStats).map((m) => ({
    ...m,
    attendanceRate: calcRate(m.present, m.late, m.total),
  }));

  res.json({
    success: true,
    data: { studentReports, classroomReports, monthlyStats },
  });
});

// POST /api/attendance  (create or update attendance sheet for date+grade+section+subject)
exports.markAttendance = asyncHandler(async (req, res) => {
  const { date, grade, section, subject, records } = req.body;
  if (!date || !grade || !section || !Array.isArray(records) || records.length === 0) {
    throw new AppError('Date, grade, section, and student attendance records are required.', 400);
  }

  const normalizedSection = section.toUpperCase();
  const normalizedSubject = subject || 'Homeroom';

  if (req.user.role === 'teacher') {
    const scope = await getTeacherScope(req.user);
    if (!isClassInScope(scope, grade, normalizedSection)) {
      throw new AppError(
        `You are not authorized to mark attendance for ${grade}-${normalizedSection}.`,
        403
      );
    }
  }

  const sheet = await Attendance.findOneAndUpdate(
    {
      date,
      grade,
      section: normalizedSection,
      subject: normalizedSubject,
    },
    {
      date,
      grade,
      section: normalizedSection,
      subject: normalizedSubject,
      markedBy: req.user._id,
      markedByName: req.user.name,
      records,
    },
    { new: true, upsert: true, runValidators: true }
  );

  // Recalculate attendanceRate for updated students based on recorded sheets
  for (const rec of records) {
    const studentSheets = await Attendance.find({ 'records.student': rec.student }).lean();
    if (studentSheets.length > 0) {
      let present = 0;
      let total = 0;
      studentSheets.forEach((s) => {
        const match = s.records.find((r) => r.student.toString() === rec.student.toString());
        if (match) {
          total += 1;
          if (match.status === 'Present' || match.status === 'Late') present += 1;
        }
      });
      if (total > 0) {
        const rate = Number(((present / total) * 100).toFixed(1));
        await Student.findByIdAndUpdate(rec.student, { attendanceRate: rate });
      }
    }
  }

  await ActivityLog.create({
    action: `Attendance marked for ${grade}-${normalizedSection} (${normalizedSubject}) on ${date}.`,
    category: 'attendance',
    actorName: req.user.name,
    actorRole: req.user.role,
  });

  res.status(201).json({ success: true, data: sheet });
});
