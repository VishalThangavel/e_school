const express = require('express');
const { body } = require('express-validator');
const attendanceController = require('../controllers/attendanceController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validateRequest = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', attendanceController.getAttendance);
router.get('/summary', attendanceController.getAttendanceSummary);

router.post(
  '/',
  authorize('admin', 'teacher'),
  [
    body('date').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Date must be in YYYY-MM-DD format'),
    body('grade').trim().notEmpty().withMessage('Grade is required'),
    body('section').trim().notEmpty().withMessage('Section is required'),
    body('records').isArray({ min: 1 }).withMessage('At least one attendance record is required'),
    validateRequest,
  ],
  attendanceController.markAttendance
);

module.exports = router;
