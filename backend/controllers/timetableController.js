const TimetableSlot = require('../models/TimetableSlot');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/timetable
exports.getTimetable = asyncHandler(async (req, res) => {
  const { grade, section, dayOfWeek } = req.query;
  const query = {};
  if (grade && grade !== 'All') query.grade = grade;
  if (section && section !== 'All') query.section = section.toUpperCase();
  if (dayOfWeek && dayOfWeek !== 'All') query.dayOfWeek = dayOfWeek;

  const slots = await TimetableSlot.find(query).sort({ dayOfWeek: 1, startTime: 1 }).lean();
  res.json({ success: true, count: slots.length, data: slots });
});

// POST /api/timetable
exports.createTimetableSlot = asyncHandler(async (req, res) => {
  const slot = await TimetableSlot.create(req.body);
  res.status(201).json({ success: true, data: slot });
});

// PUT /api/timetable/:id
exports.updateTimetableSlot = asyncHandler(async (req, res) => {
  const slot = await TimetableSlot.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!slot) throw new AppError('Timetable slot not found.', 404);
  res.json({ success: true, data: slot });
});

// DELETE /api/timetable/:id
exports.deleteTimetableSlot = asyncHandler(async (req, res) => {
  const slot = await TimetableSlot.findByIdAndDelete(req.params.id);
  if (!slot) throw new AppError('Timetable slot not found.', 404);
  res.json({ success: true, message: 'Timetable slot deleted.' });
});
