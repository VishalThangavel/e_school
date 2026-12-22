const mongoose = require('mongoose');

const classroomSchema = new mongoose.Schema(
  {
    roomCode: {
      type: String,
      required: [true, 'Room code is required'],
      unique: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, 'Classroom name is required'],
      trim: true,
    },
    building: {
      type: String,
      default: 'Academic Block A',
      trim: true,
    },
    capacity: {
      type: Number,
      required: true,
      min: 1,
      default: 40,
    },
    currentOccupancy: {
      type: Number,
      min: 0,
      default: 0,
    },
    smartEnabled: {
      type: Boolean,
      default: true,
    },
    inSession: {
      type: Boolean,
      default: false,
    },
    assignedGrade: {
      type: String,
      default: 'Grade 10-A',
    },
    temperature: {
      type: Number,
      min: 16,
      max: 32,
      default: 22,
    },
    energyProfile: {
      type: String,
      enum: ['Eco Auto', 'Lecture', 'Lab High', 'Standby'],
      default: 'Eco Auto',
    },
    gatewayOnline: {
      type: Boolean,
      default: true,
    },
    devices: {
      lights: {
        isOn: { type: Boolean, default: true },
        brightness: { type: Number, min: 0, max: 100, default: 75 },
      },
      fan: {
        isOn: { type: Boolean, default: true },
        speed: { type: String, enum: ['Low', 'Medium', 'High'], default: 'Medium' },
      },
      projector: {
        isOn: { type: Boolean, default: true },
        inputSource: { type: String, default: 'HDMI-1' },
        lampLife: { type: Number, min: 0, max: 100, default: 92 },
      },
      smartBoard: {
        isOnline: { type: Boolean, default: true },
        touchActive: { type: Boolean, default: true },
        firmware: { type: String, default: 'v4.8.2-LTS' },
      },
    },
    status: {
      type: String,
      enum: ['Online', 'Maintenance', 'Offline'],
      default: 'Online',
    },
    lastTelemetryAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

classroomSchema.index({ assignedGrade: 1, status: 1 });

module.exports = mongoose.model('Classroom', classroomSchema);
