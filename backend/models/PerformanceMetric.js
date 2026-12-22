const mongoose = require('mongoose');

const performanceMetricSchema = new mongoose.Schema(
  {
    month: { type: String, required: true },
    year: { type: Number, default: 2026 },
    order: { type: Number, required: true },
    attendancePct: { type: Number, required: true, min: 0, max: 100 },
    avgScorePct: { type: Number, required: true, min: 0, max: 100 },
    passRatePct: { type: Number, default: 97.2, min: 0, max: 100 },
    topDepartment: { type: String, default: 'Computer Science' },
  },
  { timestamps: true }
);

performanceMetricSchema.index({ year: 1, order: 1 }, { unique: true });

module.exports = mongoose.model('PerformanceMetric', performanceMetricSchema);
