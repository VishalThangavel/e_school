const express = require('express');
const { body } = require('express-validator');
const classroomController = require('../controllers/classroomController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validateRequest = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', classroomController.getClassrooms);
router.get('/:id', classroomController.getClassroomById);
router.get('/:id/events', classroomController.getClassroomEvents);

router.post(
  '/',
  authorize('admin'),
  [
    body('roomCode').trim().notEmpty().withMessage('Room code is required'),
    body('name').trim().notEmpty().withMessage('Room name is required'),
    body('capacity').optional().isInt({ min: 1, max: 500 }).withMessage('Valid capacity is required'),
    validateRequest,
  ],
  classroomController.createClassroom
);

router.put(
  '/:id',
  authorize('admin', 'teacher'),
  [
    body('status').optional().isIn(['Online', 'Maintenance', 'Offline']).withMessage('Invalid status'),
    body('capacity').optional().isInt({ min: 1, max: 500 }).withMessage('Invalid capacity'),
    validateRequest,
  ],
  classroomController.updateClassroom
);

router.patch('/:id/devices', authorize('admin', 'teacher'), classroomController.updateClassroomDevices);
router.post(
  '/:id/preset',
  authorize('admin', 'teacher'),
  [
    body('preset')
      .isIn(['Eco Auto', 'Lecture', 'Standby'])
      .withMessage('Preset must be Eco Auto, Lecture, or Standby'),
    validateRequest,
  ],
  classroomController.applyPreset
);
router.delete('/:id', authorize('admin'), classroomController.deleteClassroom);

module.exports = router;
