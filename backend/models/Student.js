const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    studentId: {
      type: String,
      required: [true, 'Student ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: [true, 'Student name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Student email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    grade: {
      type: String,
      required: [true, 'Grade is required'],
      enum: ['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'],
    },
    section: {
      type: String,
      required: [true, 'Section is required'],
      trim: true,
      uppercase: true,
    },
    rollNumber: {
      type: Number,
      default: 1,
    },
    guardianName: {
      type: String,
      trim: true,
      default: '',
    },
    guardianPhone: {
      type: String,
      trim: true,
      default: '',
    },
    enrolledSubjects: {
      type: [String],
      default: ['PHY-101', 'CS-104', 'MTH-102'],
    },
    attendanceRate: {
      type: Number,
      min: 0,
      max: 100,
      default: 95,
    },
    averageScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 88,
    },
    learningStreak: {
      type: Number,
      min: 0,
      default: 14,
    },
    status: {
      type: String,
      enum: ['Optimal', 'On Track', 'At Risk', 'Review'],
      default: 'Optimal',
    },
  },
  { timestamps: true }
);

studentSchema.index({ grade: 1, section: 1 });
studentSchema.index({ user: 1 });
studentSchema.index({ status: 1 });

module.exports = mongoose.model('Student', studentSchema);
