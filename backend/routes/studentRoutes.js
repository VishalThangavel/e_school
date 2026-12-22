const express = require('express');
const { body } = require('express-validator');
const studentController = require('../controllers/studentController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validateRequest = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', authorize('admin', 'teacher'), studentController.getStudents);
router.get('/:id', authorize('admin', 'teacher', 'student'), studentController.getStudentById);

router.post(
  '/',
  authorize('admin'),
  [
    body('name').trim().notEmpty().withMessage('Student name is required'),
    body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
    body('grade').isIn(['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12']).withMessage('Valid grade is required'),
    body('section').trim().notEmpty().withMessage('Section is required'),
    validateRequest,
  ],
  studentController.createStudent
);

router.put(
  '/:id',
  authorize('admin', 'teacher'),
  [
    body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
    body('grade').optional().isIn(['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12']).withMessage('Invalid grade'),
    body('status').optional().isIn(['Optimal', 'On Track', 'At Risk', 'Review']).withMessage('Invalid status'),
    validateRequest,
  ],
  studentController.updateStudent
);

router.delete('/:id', authorize('admin'), studentController.deleteStudent);

module.exports = router;
