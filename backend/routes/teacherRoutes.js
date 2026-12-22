const express = require('express');
const { body } = require('express-validator');
const teacherController = require('../controllers/teacherController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validateRequest = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', teacherController.getTeachers);
router.get('/:id', teacherController.getTeacherById);

router.post(
  '/',
  authorize('admin'),
  [
    body('name').trim().notEmpty().withMessage('Teacher name is required'),
    body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
    body('department').trim().notEmpty().withMessage('Department is required'),
    validateRequest,
  ],
  teacherController.createTeacher
);

router.put(
  '/:id',
  authorize('admin'),
  [
    body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
    body('status').optional().isIn(['Active', 'On Leave']).withMessage('Invalid status'),
    validateRequest,
  ],
  teacherController.updateTeacher
);

router.delete('/:id', authorize('admin'), teacherController.deleteTeacher);

module.exports = router;
