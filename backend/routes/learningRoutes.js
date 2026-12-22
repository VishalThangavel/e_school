const express = require('express');
const { body } = require('express-validator');
const learningController = require('../controllers/learningController');
const { protect, authorize } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');
const validateRequest = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', learningController.getMaterials);

router.post(
  '/',
  authorize('admin', 'teacher'),
  upload.single('file'),
  [
    body('title').trim().notEmpty().withMessage('Material title is required'),
    body('subjectName').trim().notEmpty().withMessage('Subject name is required'),
    body('grade').optional().isIn(['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12']),
    validateRequest,
  ],
  learningController.createMaterial
);

router.put(
  '/:id',
  authorize('admin', 'teacher'),
  [
    body('title').optional().trim().notEmpty().withMessage('Title cannot be empty'),
    body('grade').optional().isIn(['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12']),
    validateRequest,
  ],
  learningController.updateMaterial
);

router.patch('/:id/toggle-complete', learningController.toggleComplete);
router.delete('/:id', authorize('admin', 'teacher'), learningController.deleteMaterial);

module.exports = router;
