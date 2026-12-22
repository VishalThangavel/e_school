const User = require('../models/User');
const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const generateToken = require('../utils/generateToken');

/**
 * Helper to enrich user payload with student/teacher profile info.
 */
async function buildAuthUserPayload(user) {
  const base = {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    title: user.title,
    phone: user.phone,
    status: user.status,
    createdAt: user.createdAt,
  };

  if (user.role === 'student') {
    const student = await Student.findOne({
      $or: [{ user: user._id }, { email: user.email }],
    }).lean();
    if (student) base.studentProfile = student;
  } else if (user.role === 'teacher') {
    const teacher = await Teacher.findOne({
      $or: [{ user: user._id }, { email: user.email }],
    }).lean();
    if (teacher) base.teacherProfile = teacher;
  }

  return base;
}

// POST /api/auth/register
exports.register = asyncHandler(async (req, res) => {
  const { name, email, password, role, grade, section, department } = req.body;

  if (role === 'admin') {
    throw new AppError('Public registration for administrator accounts is not permitted.', 403);
  }

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const userRole = role === 'teacher' ? 'teacher' : 'student';
  const titleMap = {
    teacher: `${department || 'General'} Faculty · Teacher`,
    student: `${grade || 'Grade 10'}-${(section || 'A').toUpperCase()} · Student`,
  };

  const user = await User.create({
    name,
    email: email.toLowerCase(),
    password,
    role: userRole,
    title: titleMap[userRole],
  });

  if (userRole === 'student') {
    const count = await Student.countDocuments();
    await Student.create({
      user: user._id,
      studentId: `STU-2026-${String(420 + count).padStart(4, '0')}`,
      name: user.name,
      email: user.email,
      grade: grade || 'Grade 10',
      section: (section || 'A').toUpperCase(),
      rollNumber: count + 1,
    });
  } else if (userRole === 'teacher') {
    const count = await Teacher.countDocuments();
    await Teacher.create({
      user: user._id,
      teacherId: `FAC-2026-${String(20 + count).padStart(3, '0')}`,
      name: user.name,
      email: user.email,
      department: department || 'Science',
      assignedClasses: ['Grade 10-A'],
    });
  }

  const token = generateToken(user);
  const userPayload = await buildAuthUserPayload(user);

  res.status(201).json({
    success: true,
    token,
    user: userPayload,
  });
});

// POST /api/auth/login
exports.login = asyncHandler(async (req, res) => {
  const { email, password, role } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (role && user.role !== role) {
    throw new AppError(
      `This account is registered as "${user.role}". Please select the matching role tab.`,
      403
    );
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (user.status !== 'active') {
    throw new AppError('Your account is inactive. Contact the administrator.', 403);
  }

  const token = generateToken(user);
  const userPayload = await buildAuthUserPayload(user);

  res.json({
    success: true,
    token,
    user: userPayload,
  });
});

// GET /api/auth/me
exports.getMe = asyncHandler(async (req, res) => {
  const userPayload = await buildAuthUserPayload(req.user);
  res.json({
    success: true,
    user: userPayload,
  });
});

// PUT /api/auth/profile
exports.updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, title, currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');
  if (!user) throw new AppError('User not found', 404);

  if (name) user.name = name;
  if (phone !== undefined) user.phone = phone;
  if (title !== undefined) user.title = title;

  if (newPassword) {
    if (!currentPassword) {
      throw new AppError('Current password is required to set a new password.', 400);
    }
    const valid = await user.comparePassword(currentPassword);
    if (!valid) {
      throw new AppError('Current password is incorrect.', 401);
    }
    user.password = newPassword;
  }

  await user.save();
  const userPayload = await buildAuthUserPayload(user);

  res.json({
    success: true,
    message: 'Profile updated successfully.',
    user: userPayload,
  });
});

// POST /api/auth/logout
exports.logout = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    message: 'Signed out successfully.',
  });
});
