const mongoose = require('mongoose');

const deviceEventSchema = new mongoose.Schema(
  {
    classroom: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Classroom',
      required: true,
    },
    roomCode: {
      type: String,
      required: true,
      trim: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
    },
    source: {
      type: String,
      enum: ['simulation', 'mqtt-broker'],
      default: 'simulation',
    },
    topic: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['acknowledged', 'rejected', 'offline', 'error'],
      default: 'acknowledged',
    },
    details: {
      type: String,
      default: '',
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    actorName: {
      type: String,
      default: 'System',
    },
    actorRole: {
      type: String,
      default: 'admin',
    },
  },
  { timestamps: true }
);

deviceEventSchema.index({ classroom: 1, createdAt: -1 });
deviceEventSchema.index({ createdAt: -1 });

module.exports = mongoose.model('DeviceEvent', deviceEventSchema);
