const mongoose = require('mongoose');

const learningMaterialSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Material title is required'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    subjectCode: {
      type: String,
      required: [true, 'Subject code is required'],
      trim: true,
      uppercase: true,
    },
    subjectName: {
      type: String,
      required: [true, 'Subject name is required'],
      trim: true,
    },
    grade: {
      type: String,
      required: [true, 'Grade is required'],
    },
    type: {
      type: String,
      enum: ['PDF Notes', 'Video Lesson', 'Lab Guide', 'Worksheet', 'Slides'],
      default: 'PDF Notes',
    },
    resourceUrl: {
      type: String,
      default: '',
    },
    filePath: {
      type: String,
      default: '',
    },
    fileName: {
      type: String,
      default: '',
    },
    durationOrPages: {
      type: String,
      default: '15 mins',
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    uploaderName: {
      type: String,
      default: 'Faculty',
    },
    completedBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
  },
  { timestamps: true }
);

learningMaterialSchema.index({ subjectCode: 1, grade: 1 });

module.exports = mongoose.model('LearningMaterial', learningMaterialSchema);
