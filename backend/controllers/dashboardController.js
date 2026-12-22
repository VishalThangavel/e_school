const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const Classroom = require('../models/Classroom');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const TimetableSlot = require('../models/TimetableSlot');
const LearningMaterial = require('../models/LearningMaterial');
const PerformanceMetric = require('../models/PerformanceMetric');
const Notification = require('../models/Notification');
const ActivityLog = require('../models/ActivityLog');
const Attendance = require('../models/Attendance');
const asyncHandler = require('../utils/asyncHandler');
const { getTeacherScope } = require('../utils/scopeHelper');

// GET /api/dashboard/admin
exports.getAdminDashboard = asyncHandler(async (req, res) => {
  const [
    totalStudents,
    totalTeachers,
    activeTeachers,
    classrooms,
    students,
    metrics,
    activities,
    notifications,
    assignmentsCount,
    submissions,
  ] = await Promise.all([
    Student.countDocuments(),
    Teacher.countDocuments(),
    Teacher.countDocuments({ status: 'Active' }),
    Classroom.find().lean(),
    Student.find().lean(),
    PerformanceMetric.find().sort({ order: 1 }).lean(),
    ActivityLog.find().sort({ createdAt: -1 }).limit(6).lean(),
    Notification.find({ targetRoles: 'admin' }).sort({ createdAt: -1 }).limit(5).lean(),
    Assignment.countDocuments(),
    Submission.find().select('status marks').lean(),
  ]);

  const avgAttendance =
    students.length > 0
      ? Number(
          (students.reduce((sum, s) => sum + (s.attendanceRate || 0), 0) / students.length).toFixed(
            1
          )
        )
      : 0;

  const avgAcademicScore =
    students.length > 0
      ? Number(
          (students.reduce((sum, s) => sum + (s.averageScore || 0), 0) / students.length).toFixed(
            1
          )
        )
      : 0;

  const passingStudents = students.filter((s) => (s.averageScore || 0) >= 60).length;
  const passRate =
    students.length > 0 ? Number(((passingStudents / students.length) * 100).toFixed(1)) : 0;

  const smartRooms = classrooms.filter((c) => c.smartEnabled).length;
  const roomsInSession = classrooms.filter((c) => c.inSession).length;
  const boardsOnline = classrooms.filter((c) => c.devices?.smartBoard?.isOnline).length;
  const projectorsActive = classrooms.filter((c) => c.devices?.projector?.isOn).length;
  const avgTemp =
    classrooms.length > 0
      ? Math.round(classrooms.reduce((sum, c) => sum + (c.temperature || 22), 0) / classrooms.length)
      : 22;
  const maintenanceCount = classrooms.filter((c) => c.status !== 'Online').length;

  const totalCapacity = classrooms.reduce((sum, c) => sum + (c.capacity || 0), 0);
  const totalOccupancy = classrooms.reduce((sum, c) => sum + (c.currentOccupancy || 0), 0);
  const classroomUtilization =
    totalCapacity > 0 ? Number(((totalOccupancy / totalCapacity) * 100).toFixed(1)) : 0;

  const gradeCaps = {
    'Grade 9': 30,
    'Grade 10': 30,
    'Grade 11': 30,
    'Grade 12': 30,
  };
  const gradeGroups = ['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'].map((grade) => {
    const list = students.filter((s) => s.grade === grade);
    const avgAtt =
      list.length > 0
        ? Number((list.reduce((sum, s) => sum + s.attendanceRate, 0) / list.length).toFixed(1))
        : 0;
    const status = avgAtt >= 94 ? 'Optimal' : avgAtt >= 90 ? 'On Track' : 'Review';
    return {
      grade,
      enrolled: list.length,
      capacity: gradeCaps[grade],
      attendanceRate: avgAtt,
      status,
    };
  });

  res.json({
    success: true,
    data: {
      kpis: {
        totalStudents,
        totalTeachers,
        activeTeachers,
        onLeaveTeachers: Math.max(0, totalTeachers - activeTeachers),
        totalClassrooms: classrooms.length,
        smartRooms,
        roomsInSession,
        attendanceRate: avgAttendance,
        classroomUtilization,
        assignmentsCount,
        pendingReviews: submissions.filter((s) => s.status === 'Needs Review').length,
      },
      academicSummary: {
        overallAvg: avgAcademicScore,
        topDepartment: 'Computer Science',
        passRate,
      },
      deviceSummary: {
        boardsOnline,
        totalRooms: classrooms.length,
        projectorsActive,
        projectorsStandby: Math.max(0, classrooms.length - projectorsActive),
        avgTemp,
        alerts: maintenanceCount,
      },
      performanceSeries: metrics,
      gradeEnrollment: gradeGroups,
      recentActivities: activities,
      notifications,
    },
  });
});

// GET /api/dashboard/teacher
exports.getTeacherDashboard = asyncHandler(async (req, res) => {
  const scope = await getTeacherScope(req.user);

  const studentQuery =
    scope.parsedClasses.length > 0
      ? { $or: scope.parsedClasses.map((c) => ({ grade: c.grade, section: c.section })) }
      : { _id: null };

  const assignmentOr = [{ createdBy: req.user._id }];
  scope.parsedClasses.forEach((c) => assignmentOr.push({ grade: c.grade, section: c.section }));

  const [students, timetable, assignments, materials, classrooms, announcements] = await Promise.all([
    Student.find(studentQuery).lean(),
    TimetableSlot.find(
      scope.teacher
        ? { $or: [{ teacher: scope.teacher._id }, { teacherName: req.user.name }] }
        : { teacherName: req.user.name }
    )
      .sort({ startTime: 1 })
      .lean(),
    Assignment.find({ $or: assignmentOr }).sort({ dueDate: 1 }).lean(),
    LearningMaterial.find({ uploadedBy: req.user._id }).sort({ createdAt: -1 }).lean(),
    Classroom.find(
      scope.classLabels.length > 0
        ? {
            $or: [
              { _id: { $in: scope.classroomIds } },
              { assignedGrade: { $in: scope.classLabels } },
            ],
          }
        : {}
    ).lean(),
    Notification.find({ targetRoles: 'teacher' }).sort({ createdAt: -1 }).limit(5).lean(),
  ]);

  const assignmentIds = assignments.map((a) => a._id);
  const submissions = await Submission.find({ assignment: { $in: assignmentIds } })
    .sort({ submittedAt: -1 })
    .populate('assignment', 'title subjectName maxMarks')
    .lean();

  const pendingSubmissions = submissions.filter((s) => s.status === 'Needs Review');
  const avgAttendance =
    students.length > 0
      ? Number(
          (students.reduce((sum, s) => sum + (s.attendanceRate || 0), 0) / students.length).toFixed(
            1
          )
        )
      : 0;

  const sectionMap = {};
  students.forEach((s) => {
    const key = `${s.grade}-${s.section}`;
    if (!sectionMap[key]) {
      sectionMap[key] = { section: key, totalScore: 0, count: 0 };
    }
    sectionMap[key].totalScore += s.averageScore || 0;
    sectionMap[key].count += 1;
  });

  const sectionPerformance = Object.values(sectionMap).map((item) => ({
    section: item.section,
    averageScore: Number((item.totalScore / item.count).toFixed(1)),
    studentCount: item.count,
  }));

  res.json({
    success: true,
    data: {
      teacher: scope.teacher,
      assignedClasses: scope.classLabels,
      assignedClassrooms: classrooms,
      kpis: {
        assignedStudents: students.length,
        todaysClasses: timetable.length,
        pendingEvaluations: pendingSubmissions.length,
        avgClassAttendance: avgAttendance,
      },
      todaysSchedule: timetable,
      sectionPerformance,
      evaluationQueue: submissions.slice(0, 8),
      assignmentsCount: assignments.length,
      materialsCount: materials.length,
      announcements,
    },
  });
});

// GET /api/dashboard/student
exports.getStudentDashboard = asyncHandler(async (req, res) => {
  const student = await Student.findOne({
    $or: [{ user: req.user._id }, { email: req.user.email }],
  }).lean();

  if (!student) {
    return res.json({
      success: true,
      data: {
        student: null,
        assignedClassrooms: [],
        timetable: [],
        assignments: [],
        subjects: [],
        recentMaterials: [],
        recentAttendance: [],
        announcements: [],
      },
    });
  }

  const classLabel = `${student.grade}-${student.section}`;

  const [timetable, assignments, submissions, materials, announcements, classrooms, attendanceSheets] =
    await Promise.all([
      TimetableSlot.find({ grade: student.grade, section: student.section })
        .sort({ startTime: 1 })
        .lean(),
      Assignment.find({ grade: student.grade, section: student.section })
        .sort({ dueDate: 1 })
        .lean(),
      Submission.find({ student: student._id }).lean(),
      LearningMaterial.find({ grade: student.grade }).sort({ createdAt: -1 }).lean(),
      Notification.find({
        category: 'announcement',
        targetRoles: 'student',
      })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      Classroom.find({ assignedGrade: classLabel })
        .select('roomCode name building status currentOccupancy capacity temperature')
        .lean(),
      Attendance.find({ grade: student.grade, section: student.section })
        .sort({ date: -1 })
        .limit(8)
        .lean(),
    ]);

  const submissionByAssignment = {};
  submissions.forEach((sub) => {
    submissionByAssignment[sub.assignment.toString()] = sub;
  });

  const enrichedAssignments = assignments.map((a) => ({
    ...a,
    submission: submissionByAssignment[a._id.toString()] || null,
  }));

  const recentAttendance = [];
  attendanceSheets.forEach((sheet) => {
    const rec = sheet.records.find(
      (r) =>
        r.student.toString() === student._id.toString() ||
        r.studentId === student.studentId
    );
    if (rec) {
      recentAttendance.push({
        _id: `${sheet._id}-${rec.student}`,
        date: sheet.date,
        subject: sheet.subject,
        status: rec.status,
      });
    }
  });

  const subjectProgressMap = {};
  materials.forEach((m) => {
    if (!subjectProgressMap[m.subjectCode]) {
      subjectProgressMap[m.subjectCode] = {
        subjectCode: m.subjectCode,
        subjectName: m.subjectName,
        totalItems: 0,
        completedItems: 0,
      };
    }
    subjectProgressMap[m.subjectCode].totalItems += 1;
    const isCompleted = (m.completedBy || []).some(
      (uid) => uid.toString() === req.user._id.toString()
    );
    if (isCompleted) {
      subjectProgressMap[m.subjectCode].completedItems += 1;
    }
  });

  const subjects = Object.values(subjectProgressMap).map((s) => ({
    ...s,
    progressPct: s.totalItems > 0 ? Math.round((s.completedItems / s.totalItems) * 100) : 0,
  }));

  res.json({
    success: true,
    data: {
      student,
      assignedClassrooms: classrooms,
      timetable,
      assignments: enrichedAssignments,
      subjects,
      recentMaterials: materials.slice(0, 6),
      recentAttendance,
      announcements,
    },
  });
});
