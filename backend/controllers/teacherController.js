const Teacher = require('../models/Teacher');
const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/teachers
exports.getTeachers = asyncHandler(async (req, res) => {
  const { department, status, search } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));

  const query = {};
  if (department && department !== 'All') query.department = department;
  if (status && status !== 'All') query.status = status;
  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { teacherId: { $regex: search, $options: 'i' } },
      { department: { $regex: search, $options: 'i' } },
    ];
  }

  // Students only receive public faculty directory attributes (no personal phone numbers)
  const projection =
    req.user.role === 'student'
      ? 'teacherId name email department qualification assignedClasses status'
      : '';

  const [teachers, total] = await Promise.all([
    Teacher.find(query)
      .select(projection)
      .sort({ name: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Teacher.countDocuments(query),
  ]);

  res.json({
    success: true,
    count: teachers.length,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    data: teachers,
  });
});

// GET /api/teachers/:id
exports.getTeacherById = asyncHandler(async (req, res) => {
  const projection =
    req.user.role === 'student'
      ? 'teacherId name email department qualification assignedClasses status'
      : '';
  const teacher = await Teacher.findById(req.params.id).select(projection).lean();
  if (!teacher) throw new AppError('Teacher not found.', 404);
  res.json({ success: true, data: teacher });
});

// POST /api/teachers
exports.createTeacher = asyncHandler(async (req, res) => {
  const { name, email, department, qualification, assignedClasses, phone, status, password } =
    req.body;

  const existing = await Teacher.findOne({ email: email.toLowerCase() });
  if (existing) throw new AppError('A faculty member with this email already exists.', 409);

  const count = await Teacher.countDocuments();
  const teacherId = req.body.teacherId || `FAC-2026-${String(15 + count).padStart(3, '0')}`;

  let user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    user = await User.create({
      name,
      email: email.toLowerCase(),
      password: password || 'Password@123',
      role: 'teacher',
      title: `${department} Faculty · Teacher`,
      phone: phone || '',
    });
  }

  const teacher = await Teacher.create({
    user: user._id,
    teacherId,
    name,
    email: email.toLowerCase(),
    department,
    qualification: qualification || 'M.Sc., B.Ed.',
    assignedClasses: Array.isArray(assignedClasses)
      ? assignedClasses
      : typeof assignedClasses === 'string' && assignedClasses.trim()
      ? assignedClasses.split(',').map((c) => c.trim()).filter(Boolean)
      : ['Grade 10-A'],
    phone: phone || '',
    status: status || 'Active',
  });

  await ActivityLog.create({
    action: `Faculty member ${teacher.name} (${teacher.department}) added.`,
    category: 'enrollment',
    actorName: req.user.name,
    actorRole: req.user.role,
  });

  res.status(201).json({ success: true, data: teacher });
});

// PUT /api/teachers/:id
exports.updateTeacher = asyncHandler(async (req, res) => {
  const whitelist = ['name', 'department', 'qualification', 'assignedClasses', 'phone', 'status'];
  const updates = {};

  whitelist.forEach((field) => {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  });

  if (typeof updates.assignedClasses === 'string') {
    updates.assignedClasses = updates.assignedClasses
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }

  const teacher = await Teacher.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });
  if (!teacher) throw new AppError('Teacher not found.', 404);
  res.json({ success: true, data: teacher });
});

// DELETE /api/teachers/:id
exports.deleteTeacher = asyncHandler(async (req, res) => {
  const teacher = await Teacher.findByIdAndDelete(req.params.id);
  if (!teacher) throw new AppError('Teacher not found.', 404);

  await ActivityLog.create({
    action: `Faculty record for ${teacher.name} (${teacher.teacherId}) removed.`,
    category: 'enrollment',
    actorName: req.user.name,
    actorRole: req.user.role,
  });

  res.json({ success: true, message: 'Teacher record removed.' });
});
