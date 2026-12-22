const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', analyticsController.getAnalytics);
router.get('/export', authorize('admin', 'teacher'), analyticsController.exportReport);

module.exports = router;
