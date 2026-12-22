const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { getJwtSecret, getAllowedOrigins } = require('../config/env');

let ioInstance = null;

function initSocket(httpServer, clientOrigin) {
  const { Server } = require('socket.io');
  const origins = clientOrigin === '*' ? '*' : getAllowedOrigins();

  ioInstance = new Server(httpServer, {
    cors: {
      origin: origins,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      credentials: true,
    },
  });

  // Authenticate every Socket.io connection using JWT
  ioInstance.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = jwt.verify(token, getJwtSecret());
      const user = await User.findById(decoded.id).select('_id role name status').lean();
      if (!user || user.status !== 'active') {
        return next(new Error('User session inactive'));
      }

      socket.user = user;
      return next();
    } catch (err) {
      return next(new Error('Invalid or expired authentication token'));
    }
  });

  ioInstance.on('connection', (socket) => {
    if (socket.user?.role) {
      socket.join(`role:${socket.user.role}`);
      socket.join(`user:${socket.user._id.toString()}`);
    }

    socket.on('join:room', (roomCode) => {
      if (
        roomCode &&
        typeof roomCode === 'string' &&
        ['admin', 'teacher'].includes(socket.user?.role)
      ) {
        socket.join(`classroom:${roomCode}`);
      }
    });
  });

  return ioInstance;
}

function emitEvent(event, payload) {
  if (ioInstance) {
    ioInstance.emit(event, payload);
  }
}

function emitToRoles(roles, event, payload) {
  if (!ioInstance) return;
  if (!Array.isArray(roles) || roles.length === 0) {
    ioInstance.emit(event, payload);
    return;
  }
  roles.forEach((role) => {
    ioInstance.to(`role:${role}`).emit(event, payload);
  });
}

module.exports = { initSocket, emitEvent, emitToRoles };
