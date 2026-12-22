const express = require('express');
const rateLimit = require('express-rate-limit');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const validateRequest = require('../middleware/validateMiddleware');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 500 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again in 15 minutes.',
  },
});

router.post(
  '/register',
  authLimiter,
  [
    body('name').trim().notEmpty().withMessage('Full name is required').isLength({ max: 100 }),
    body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
    body('password')
      .isLength({ min: 6, max: 128 })
      .withMessage('Password must be between 6 and 128 characters'),
    body('role')
      .optional()
      .custom((value) => {
        if (value === 'admin') {
          throw new Error('Public registration for administrator accounts is disabled.');
        }
        if (!['teacher', 'student'].includes(value)) {
          throw new Error('Role must be teacher or student.');
        }
        return true;
      }),
    body('grade')
      .optional()
      .isIn(['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'])
      .withMessage('Invalid grade selection'),
    validateRequest,
  ],
  authController.register
);

router.post(
  '/login',
  authLimiter,
  [
    body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
    body('password').notEmpty().withMessage('Password is required'),
    body('role').optional().isIn(['admin', 'teacher', 'student']).withMessage('Invalid role'),
    validateRequest,
  ],
  authController.login
);

router.get('/me', protect, authController.getMe);

router.put(
  '/profile',
  protect,
  [
    body('name').optional().trim().notEmpty().withMessage('Name cannot be empty').isLength({ max: 100 }),
    body('phone').optional().trim().isLength({ max: 30 }).withMessage('Phone number is too long'),
    body('title').optional().trim().isLength({ max: 100 }).withMessage('Title is too long'),
    body('newPassword')
      .optional({ values: 'falsy' })
      .isLength({ min: 6, max: 128 })
      .withMessage('New password must be at least 6 characters'),
    validateRequest,
  ],
  authController.updateProfile
);

router.post('/logout', protect, authController.logout);

module.exports = router;
