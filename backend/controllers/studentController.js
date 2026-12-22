const Student = require('../models/Student');
const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { getTeacherScope, isClassInScope } = require('../utils/scopeHelper');

// GET /api/students
exports.getStudents = asyncHandler(async (req, res) => {
  const { grade, section, status, search } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));

  const query = {};
  if (grade && grade !== 'All') query.grade = grade;
  if (section && section !== 'All') query.section = section.toUpperCase();
  if (status && status !== 'All') query.status = status;
  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { studentId: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }

  // Scope teachers to students in their assigned classes
  if (req.user.role === 'teacher') {
    const scope = await getTeacherScope(req.user);
    if (scope.parsedClasses.length === 0) {
      return res.json({
        success: true,
        count: 0,
        pagination: { page, limit, total: 0, totalPages: 1 },
        data: [],
      });
    }
    const classOr = scope.parsedClasses.map((c) => ({ grade: c.grade, section: c.section }));
    query.$and = [...(query.$and || []), { $or: classOr }];
  }

  const [students, total] = await Promise.all([
    Student.find(query)
      .sort({ grade: 1, section: 1, rollNumber: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Student.countDocuments(query),
  ]);

  res.json({
    success: true,
    count: students.length,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    data: students,
  });
});

// GET /api/students/:id
exports.getStudentById = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id).lean();
  if (!student) throw new AppError('Student not found.', 404);

  if (req.user.role === 'student') {
    const ownsRecord =
      (student.user && student.user.toString() === req.user._id.toString()) ||
      student.email === req.user.email;
    if (!ownsRecord) {
      throw new AppError('You are not authorized to view another student record.', 403);
    }
  } else if (req.user.role === 'teacher') {
    const scope = await getTeacherScope(req.user);
    if (!isClassInScope(scope, student.grade, student.section)) {
      throw new AppError('You are not authorized to access students outside your assigned classes.', 403);
    }
  }

  res.json({ success: true, data: student });
});

// POST /api/students
exports.createStudent = asyncHandler(async (req, res) => {
  const {
    name,
    email,
    grade,
    section,
    rollNumber,
    guardianName,
    guardianPhone,
    enrolledSubjects,
    password,
  } = req.body;

  const existing = await Student.findOne({ email: email.toLowerCase() });
  if (existing) throw new AppError('A student with this email already exists.', 409);

  const count = await Student.countDocuments();
  const studentId = req.body.studentId || `STU-2026-${String(430 + count).padStart(4, '0')}`;

  let user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    user = await User.create({
      name,
      email: email.toLowerCase(),
      password: password || 'Password@123',
      role: 'student',
      title: `${grade}-${(section || 'A').toUpperCase()} · Student`,
    });
  }

  const student = await Student.create({
    user: user._id,
    studentId,
    name,
    email: email.toLowerCase(),
    grade,
    section: (section || 'A').toUpperCase(),
    rollNumber: rollNumber || count + 1,
    guardianName: guardianName || '',
    guardianPhone: guardianPhone || '',
    enrolledSubjects: enrolledSubjects || ['PHY-101', 'CS-104', 'MTH-102'],
  });

  await ActivityLog.create({
    action: `New student ${student.name} (${student.studentId}) enrolled in ${student.grade}-${student.section}.`,
    category: 'enrollment',
    actorName: req.user.name,
    actorRole: req.user.role,
  });

  res.status(201).json({ success: true, data: student });
});

// PUT /api/students/:id
exports.updateStudent = asyncHandler(async (req, res) => {
  const existing = await Student.findById(req.params.id);
  if (!existing) throw new AppError('Student not found.', 404);

  if (req.user.role === 'teacher') {
    const scope = await getTeacherScope(req.user);
    if (!isClassInScope(scope, existing.grade, existing.section)) {
      throw new AppError('You are not authorized to update students outside your assigned classes.', 403);
    }
  }

  const allowedUpdates = {};
  const whitelist = [
    'name',
    'grade',
    'section',
    'rollNumber',
    'guardianName',
    'guardianPhone',
    'enrolledSubjects',
    'status',
  ];
  whitelist.forEach((field) => {
    if (req.body[field] !== undefined) {
      allowedUpdates[field] =
        field === 'section' && typeof req.body[field] === 'string'
          ? req.body[field].toUpperCase()
          : req.body[field];
    }
  });

  const student = await Student.findByIdAndUpdate(req.params.id, allowedUpdates, {
    new: true,
    runValidators: true,
  });

  res.json({ success: true, data: student });
});

// DELETE /api/students/:id
exports.deleteStudent = asyncHandler(async (req, res) => {
  const student = await Student.findByIdAndDelete(req.params.id);
  if (!student) throw new AppError('Student not found.', 404);

  await ActivityLog.create({
    action: `Student ${student.name} (${student.studentId}) removed from directory.`,
    category: 'enrollment',
    actorName: req.user.name,
    actorRole: req.user.role,
  });

  res.json({ success: true, message: 'Student record removed.' });
});
