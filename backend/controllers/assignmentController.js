const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Student = require('../models/Student');
const Notification = require('../models/Notification');
const ActivityLog = require('../models/ActivityLog');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { emitToRoles } = require('../services/socketService');
const { getTeacherScope, isClassInScope } = require('../utils/scopeHelper');

// GET /api/assignments
exports.getAssignments = asyncHandler(async (req, res) => {
  const { grade, section, subjectCode } = req.query;
  const query = {};
  if (grade && grade !== 'All') query.grade = grade;
  if (section && section !== 'All') query.section = section.toUpperCase();
  if (subjectCode && subjectCode !== 'All') query.subjectCode = subjectCode.toUpperCase();

  let student = null;
  if (req.user.role === 'student') {
    student = await Student.findOne({
      $or: [{ user: req.user._id }, { email: req.user.email }],
    }).lean();
    if (student && !grade) query.grade = student.grade;
    if (student && !section) query.section = student.section;
  } else if (req.user.role === 'teacher') {
    const scope = await getTeacherScope(req.user);
    const orClauses = [{ createdBy: req.user._id }];
    scope.parsedClasses.forEach((c) => orClauses.push({ grade: c.grade, section: c.section }));
    query.$and = [...(query.$and || []), { $or: orClauses }];
  }

  const assignments = await Assignment.find(query).sort({ dueDate: 1 }).lean();

  if (req.user.role === 'student') {
    const subs = student ? await Submission.find({ student: student._id }).lean() : [];
    const subMap = {};
    subs.forEach((s) => {
      subMap[s.assignment.toString()] = s;
    });
    const enriched = assignments.map((a) => ({
      ...a,
      submission: subMap[a._id.toString()] || null,
    }));
    return res.json({ success: true, count: enriched.length, data: enriched });
  }

  const assignmentIds = assignments.map((a) => a._id);
  const allSubs = await Submission.find({ assignment: { $in: assignmentIds } }).lean();
  const countMap = {};
  allSubs.forEach((s) => {
    const key = s.assignment.toString();
    if (!countMap[key]) countMap[key] = { total: 0, pending: 0, graded: 0 };
    countMap[key].total += 1;
    if (s.status === 'Needs Review') countMap[key].pending += 1;
    if (s.status === 'Graded') countMap[key].graded += 1;
  });

  const enriched = assignments.map((a) => ({
    ...a,
    submissionStats: countMap[a._id.toString()] || { total: 0, pending: 0, graded: 0 },
  }));

  res.json({ success: true, count: enriched.length, data: enriched });
});

// POST /api/assignments
exports.createAssignment = asyncHandler(async (req, res) => {
  const { title, description, subjectCode, subjectName, grade, section, dueDate, maxMarks } =
    req.body;

  if (req.user.role === 'teacher') {
    const scope = await getTeacherScope(req.user);
    if (!isClassInScope(scope, grade || 'Grade 10', section || 'A')) {
      throw new AppError(
        `You are not authorized to assign work to ${grade || 'Grade 10'}-${(section || 'A').toUpperCase()}.`,
        403
      );
    }
  }

  const assignment = await Assignment.create({
    title,
    description,
    subjectCode: (subjectCode || 'GEN-101').toUpperCase(),
    subjectName: subjectName || 'General',
    grade: grade || 'Grade 10',
    section: (section || 'A').toUpperCase(),
    dueDate,
    maxMarks: maxMarks || 100,
    createdBy: req.user._id,
    teacherName: req.user.name,
  });

  const notif = await Notification.create({
    title: `New Assignment: ${assignment.title}`,
    message: `${assignment.subjectName} (${assignment.grade}-${assignment.section}) due ${new Date(
      assignment.dueDate
    ).toLocaleDateString()}.`,
    category: 'assignment',
    severity: 'info',
    targetRoles: ['student', 'teacher'],
    createdBy: req.user._id,
    authorName: req.user.name,
  });
  emitToRoles(['student', 'teacher'], 'notification:new', notif);

  await ActivityLog.create({
    action: `${req.user.name} created assignment "${assignment.title}" for ${assignment.grade}-${assignment.section}.`,
    category: 'academic',
    actorName: req.user.name,
    actorRole: req.user.role,
  });

  res.status(201).json({ success: true, data: assignment });
});

// PUT /api/assignments/:id
exports.updateAssignment = asyncHandler(async (req, res) => {
  const assignment = await Assignment.findById(req.params.id);
  if (!assignment) throw new AppError('Assignment not found.', 404);

  if (req.user.role === 'teacher') {
    const scope = await getTeacherScope(req.user);
    const owns = assignment.createdBy?.toString() === req.user._id.toString();
    if (!owns && !isClassInScope(scope, assignment.grade, assignment.section)) {
      throw new AppError('You are not authorized to edit this assignment.', 403);
    }
  }

  const whitelist = [
    'title',
    'description',
    'subjectCode',
    'subjectName',
    'grade',
    'section',
    'dueDate',
    'maxMarks',
    'status',
  ];
  whitelist.forEach((field) => {
    if (req.body[field] !== undefined) {
      assignment[field] =
        field === 'section' || field === 'subjectCode'
          ? String(req.body[field]).toUpperCase()
          : req.body[field];
    }
  });

  await assignment.save();
  res.json({ success: true, data: assignment });
});

// DELETE /api/assignments/:id
exports.deleteAssignment = asyncHandler(async (req, res) => {
  const assignment = await Assignment.findById(req.params.id);
  if (!assignment) throw new AppError('Assignment not found.', 404);

  if (
    req.user.role === 'teacher' &&
    assignment.createdBy?.toString() !== req.user._id.toString()
  ) {
    throw new AppError('You can only delete assignments you created.', 403);
  }

  await assignment.deleteOne();
  await Submission.deleteMany({ assignment: req.params.id });
  res.json({ success: true, message: 'Assignment deleted.' });
});

// GET /api/assignments/submissions/all (teacher/admin evaluation queue)
exports.getAllSubmissions = asyncHandler(async (req, res) => {
  const { status, assignmentId } = req.query;
  const query = {};
  if (status && status !== 'All') query.status = status;
  if (assignmentId) query.assignment = assignmentId;

  if (req.user.role === 'teacher' && !assignmentId) {
    const scope = await getTeacherScope(req.user);
    const orClauses = [{ createdBy: req.user._id }];
    scope.parsedClasses.forEach((c) => orClauses.push({ grade: c.grade, section: c.section }));
    const scopedAssignments = await Assignment.find({ $or: orClauses }).select('_id').lean();
    query.assignment = { $in: scopedAssignments.map((a) => a._id) };
  }

  const submissions = await Submission.find(query)
    .sort({ submittedAt: -1 })
    .populate('assignment', 'title subjectName subjectCode grade section maxMarks dueDate')
    .lean();

  res.json({ success: true, count: submissions.length, data: submissions });
});

// GET /api/assignments/:id/submissions
exports.getAssignmentSubmissions = asyncHandler(async (req, res) => {
  const assignment = await Assignment.findById(req.params.id).lean();
  if (!assignment) throw new AppError('Assignment not found.', 404);

  if (req.user.role === 'student') {
    const student = await Student.findOne({
      $or: [{ user: req.user._id }, { email: req.user.email }],
    }).lean();
    if (!student) return res.json({ success: true, count: 0, data: [] });
    const subs = await Submission.find({
      assignment: assignment._id,
      student: student._id,
    }).lean();
    return res.json({ success: true, count: subs.length, data: subs });
  }

  const subs = await Submission.find({ assignment: assignment._id })
    .sort({ submittedAt: -1 })
    .lean();
  res.json({ success: true, count: subs.length, data: subs });
});

// POST /api/assignments/:id/submit (student submits work)
exports.submitAssignment = asyncHandler(async (req, res) => {
  const assignment = await Assignment.findById(req.params.id);
  if (!assignment) throw new AppError('Assignment not found.', 404);

  const student = await Student.findOne({
    $or: [{ user: req.user._id }, { email: req.user.email }],
  });
  if (!student) throw new AppError('Student profile not found for this account.', 404);

  const { content } = req.body;
  const attachmentUrl = req.file ? `/api/files/${req.file.filename}` : '';
  const fileName = req.file ? req.file.originalname : '';

  const submission = await Submission.findOneAndUpdate(
    { assignment: assignment._id, student: student._id },
    {
      assignment: assignment._id,
      student: student._id,
      studentUser: req.user._id,
      studentName: student.name,
      studentSection: `${student.grade.replace('Grade ', '')}-${student.section}`,
      content,
      ...(attachmentUrl ? { attachmentUrl, fileName } : {}),
      submittedAt: new Date(),
      status: 'Needs Review',
    },
    { new: true, upsert: true, runValidators: true }
  );

  await ActivityLog.create({
    action: `${student.name} submitted "${assignment.title}".`,
    category: 'academic',
    actorName: student.name,
    actorRole: 'student',
  });

  res.status(201).json({ success: true, data: submission });
});

// PATCH /api/assignments/submissions/:submissionId/grade (teacher/admin grades submission)
exports.gradeSubmission = asyncHandler(async (req, res) => {
  const { marks, feedback } = req.body;
  const submission = await Submission.findById(req.params.submissionId).populate('assignment');
  if (!submission) throw new AppError('Submission not found.', 404);

  if (req.user.role === 'teacher' && submission.assignment) {
    const scope = await getTeacherScope(req.user);
    const owns = submission.assignment.createdBy?.toString() === req.user._id.toString();
    if (!owns && !isClassInScope(scope, submission.assignment.grade, submission.assignment.section)) {
      throw new AppError('You are not authorized to evaluate submissions for this class.', 403);
    }
  }

  const maxMarks = submission.assignment?.maxMarks || 100;
  const numericMarks = Number(marks);
  if (Number.isNaN(numericMarks) || numericMarks < 0 || numericMarks > maxMarks) {
    throw new AppError(`Marks must be between 0 and ${maxMarks}.`, 400);
  }

  submission.marks = numericMarks;
  submission.feedback = feedback || '';
  submission.status = 'Graded';
  submission.gradedBy = req.user._id;
  submission.gradedAt = new Date();
  await submission.save();

  // Update student's averageScore based on graded submissions
  const gradedSubs = await Submission.find({
    student: submission.student,
    status: 'Graded',
  })
    .populate('assignment', 'maxMarks')
    .lean();

  if (gradedSubs.length > 0) {
    const avgPct =
      gradedSubs.reduce((acc, s) => {
        const m = s.assignment?.maxMarks || 100;
        return acc + (s.marks / m) * 100;
      }, 0) / gradedSubs.length;
    await Student.findByIdAndUpdate(submission.student, {
      averageScore: Number(avgPct.toFixed(1)),
    });
  }

  res.json({ success: true, data: submission });
});
