const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { emitToRoles } = require('../services/socketService');

// GET /api/notifications
exports.getNotifications = asyncHandler(async (req, res) => {
  const notifications = await Notification.find({
    targetRoles: req.user.role,
  })
    .sort({ createdAt: -1 })
    .limit(30)
    .lean();

  const userIdStr = req.user._id.toString();
  const formatted = notifications.map((n) => ({
    ...n,
    isRead: (n.readBy || []).some((id) => id.toString() === userIdStr),
  }));

  const unreadCount = formatted.filter((n) => !n.isRead).length;

  res.json({
    success: true,
    unreadCount,
    data: formatted,
  });
});

// POST /api/notifications
exports.createNotification = asyncHandler(async (req, res) => {
  const { title, message, category, severity, targetRoles } = req.body;
  const roles =
    Array.isArray(targetRoles) && targetRoles.length > 0
      ? targetRoles
      : ['admin', 'teacher', 'student'];

  const notif = await Notification.create({
    title,
    message,
    category: category || 'announcement',
    severity: severity || 'info',
    targetRoles: roles,
    createdBy: req.user._id,
    authorName: req.user.name,
    readBy: [req.user._id],
  });

  emitToRoles(roles, 'notification:new', notif);

  res.status(201).json({ success: true, data: notif });
});

// PATCH /api/notifications/:id/read
exports.markAsRead = asyncHandler(async (req, res) => {
  const notif = await Notification.findByIdAndUpdate(
    req.params.id,
    { $addToSet: { readBy: req.user._id } },
    { new: true }
  );
  if (!notif) throw new AppError('Notification not found.', 404);
  res.json({ success: true, data: notif });
});

// PATCH /api/notifications/read-all
exports.markAllAsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { targetRoles: req.user.role },
    { $addToSet: { readBy: req.user._id } }
  );
  res.json({ success: true, message: 'All notifications marked as read.' });
});
