const LearningMaterial = require('../models/LearningMaterial');
const Student = require('../models/Student');
const ActivityLog = require('../models/ActivityLog');
const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { emitToRoles } = require('../services/socketService');

// GET /api/learning
exports.getMaterials = asyncHandler(async (req, res) => {
  const { grade, subjectCode, type, search } = req.query;
  const query = {};
  if (grade && grade !== 'All') query.grade = grade;
  if (subjectCode && subjectCode !== 'All') query.subjectCode = subjectCode.toUpperCase();
  if (type && type !== 'All') query.type = type;
  if (search) {
    query.$or = [
      { title: { $regex: search, $options: 'i' } },
      { subjectName: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } },
    ];
  }

  // If student didn't explicitly pick a grade filter, default to their enrolled grade
  if (req.user.role === 'student' && !grade) {
    const student = await Student.findOne({
      $or: [{ user: req.user._id }, { email: req.user.email }],
    })
      .select('grade')
      .lean();
    if (student?.grade) {
      query.grade = student.grade;
    }
  }

  const materials = await LearningMaterial.find(query).sort({ createdAt: -1 }).lean();
  const formatted = materials.map((m) => ({
    ...m,
    completed: (m.completedBy || []).some((id) => id.toString() === req.user._id.toString()),
  }));

  res.json({ success: true, count: formatted.length, data: formatted });
});

// POST /api/learning
exports.createMaterial = asyncHandler(async (req, res) => {
  const { title, description, subjectCode, subjectName, grade, type, resourceUrl, durationOrPages } =
    req.body;

  const filePath = req.file ? `/api/files/${req.file.filename}` : '';
  const fileName = req.file ? req.file.originalname : '';

  const material = await LearningMaterial.create({
    title,
    description: description || '',
    subjectCode: (subjectCode || 'GEN-101').toUpperCase(),
    subjectName: subjectName || 'General',
    grade: grade || 'Grade 10',
    type: type || 'PDF Notes',
    resourceUrl: resourceUrl || '',
    filePath,
    fileName,
    durationOrPages: durationOrPages || (req.file ? 'Uploaded File' : '15 mins'),
    uploadedBy: req.user._id,
    uploaderName: req.user.name,
  });

  await ActivityLog.create({
    action: `${req.user.name} uploaded "${material.title}" for ${material.grade} ${material.subjectName}.`,
    category: 'academic',
    actorName: req.user.name,
    actorRole: req.user.role,
  });

  const notif = await Notification.create({
    title: `New ${material.type}: ${material.subjectName}`,
    message: `${material.title} is now available in Digital Learning.`,
    category: 'system',
    severity: 'info',
    targetRoles: ['student', 'teacher'],
    createdBy: req.user._id,
    authorName: req.user.name,
  });
  emitToRoles(['student', 'teacher'], 'notification:new', notif);

  res.status(201).json({ success: true, data: material });
});

// PUT /api/learning/:id
exports.updateMaterial = asyncHandler(async (req, res) => {
  const material = await LearningMaterial.findById(req.params.id);
  if (!material) throw new AppError('Learning material not found.', 404);

  if (
    req.user.role === 'teacher' &&
    material.uploadedBy &&
    material.uploadedBy.toString() !== req.user._id.toString()
  ) {
    throw new AppError('You can only edit learning materials you uploaded.', 403);
  }

  const whitelist = [
    'title',
    'description',
    'subjectCode',
    'subjectName',
    'grade',
    'type',
    'resourceUrl',
    'durationOrPages',
  ];
  whitelist.forEach((field) => {
    if (req.body[field] !== undefined) {
      material[field] =
        field === 'subjectCode' ? String(req.body[field]).toUpperCase() : req.body[field];
    }
  });

  await material.save();
  res.json({ success: true, data: material });
});

// PATCH /api/learning/:id/toggle-complete
exports.toggleComplete = asyncHandler(async (req, res) => {
  const material = await LearningMaterial.findById(req.params.id);
  if (!material) throw new AppError('Learning material not found.', 404);

  const userIdStr = req.user._id.toString();
  const idx = material.completedBy.findIndex((id) => id.toString() === userIdStr);
  let completed;
  if (idx >= 0) {
    material.completedBy.splice(idx, 1);
    completed = false;
  } else {
    material.completedBy.push(req.user._id);
    completed = true;
  }
  await material.save();

  res.json({ success: true, completed, data: material });
});

// DELETE /api/learning/:id
exports.deleteMaterial = asyncHandler(async (req, res) => {
  const material = await LearningMaterial.findById(req.params.id);
  if (!material) throw new AppError('Learning material not found.', 404);

  if (
    req.user.role === 'teacher' &&
    material.uploadedBy &&
    material.uploadedBy.toString() !== req.user._id.toString()
  ) {
    throw new AppError('You can only delete learning materials you uploaded.', 403);
  }

  await material.deleteOne();
  res.json({ success: true, message: 'Material deleted.' });
});
