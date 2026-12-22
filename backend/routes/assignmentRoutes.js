const express = require('express');
const { body } = require('express-validator');
const assignmentController = require('../controllers/assignmentController');
const { protect, authorize } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');
const validateRequest = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', assignmentController.getAssignments);
router.get('/submissions/all', authorize('admin', 'teacher'), assignmentController.getAllSubmissions);
router.get('/:id/submissions', assignmentController.getAssignmentSubmissions);

router.post(
  '/',
  authorize('admin', 'teacher'),
  [
    body('title').trim().notEmpty().withMessage('Assignment title is required'),
    body('description').trim().notEmpty().withMessage('Assignment description is required'),
    body('dueDate').notEmpty().withMessage('Due date is required'),
    body('maxMarks').optional().isInt({ min: 1, max: 1000 }).withMessage('Invalid max marks'),
    validateRequest,
  ],
  assignmentController.createAssignment
);

router.put(
  '/:id',
  authorize('admin', 'teacher'),
  [
    body('title').optional().trim().notEmpty().withMessage('Title cannot be empty'),
    body('maxMarks').optional().isInt({ min: 1, max: 1000 }).withMessage('Invalid max marks'),
    validateRequest,
  ],
  assignmentController.updateAssignment
);

router.delete('/:id', authorize('admin', 'teacher'), assignmentController.deleteAssignment);

router.post(
  '/:id/submit',
  authorize('student'),
  upload.single('file'),
  [body('content').trim().notEmpty().withMessage('Submission response cannot be empty'), validateRequest],
  assignmentController.submitAssignment
);

router.patch(
  '/submissions/:submissionId/grade',
  authorize('admin', 'teacher'),
  [
    body('marks').isNumeric().withMessage('Marks must be a valid number'),
    validateRequest,
  ],
  assignmentController.gradeSubmission
);

module.exports = router;
