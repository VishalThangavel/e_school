const express = require('express');
const { body } = require('express-validator');
const timetableController = require('../controllers/timetableController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validateRequest = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', timetableController.getTimetable);

router.post(
  '/',
  authorize('admin', 'teacher'),
  [
    body('title').trim().notEmpty().withMessage('Session title is required'),
    body('subjectCode').trim().notEmpty().withMessage('Subject code is required'),
    body('subjectName').trim().notEmpty().withMessage('Subject name is required'),
    body('grade').trim().notEmpty().withMessage('Grade is required'),
    body('section').trim().notEmpty().withMessage('Section is required'),
    body('teacherName').trim().notEmpty().withMessage('Teacher name is required'),
    body('roomName').trim().notEmpty().withMessage('Room name is required'),
    body('startTime').trim().notEmpty().withMessage('Start time is required'),
    body('endTime').trim().notEmpty().withMessage('End time is required'),
    validateRequest,
  ],
  timetableController.createTimetableSlot
);

router.put('/:id', authorize('admin', 'teacher'), timetableController.updateTimetableSlot);
router.delete('/:id', authorize('admin', 'teacher'), timetableController.deleteTimetableSlot);

module.exports = router;
