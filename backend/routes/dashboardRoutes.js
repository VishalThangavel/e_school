const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);
router.get('/admin', authorize('admin', 'teacher'), dashboardController.getAdminDashboard);
router.get('/teacher', authorize('teacher', 'admin'), dashboardController.getTeacherDashboard);
router.get('/student', authorize('student', 'teacher', 'admin'), dashboardController.getStudentDashboard);

module.exports = router;
