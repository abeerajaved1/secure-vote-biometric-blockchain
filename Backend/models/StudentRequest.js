// backend/models/StudentRequest.js
const mongoose = require('mongoose');

const studentRequestSchema = new mongoose.Schema({
  fullName: {
    type: String,
    required: true,
    trim: true,
  },
  rollNumber: {
    type: String,
    required: true,
    trim: true,
    unique: true, // prevent duplicate roll numbers
  },
  department: {
    type: String,
    required: true,
    trim: true,
  },
  classBatch: {
    type: String,
    required: true,
    trim: true,
  },
  email: {  // ← added so we know who requested (linked to Voter)
    type: String,
    required: true,
    lowercase: true,
    trim: true,
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending',
  },
  requestedBy: {  // optional: Google ID or session user ID if you have auth
    type: String,
    default: null,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
  adminComment: {  // optional: why rejected, etc.
    type: String,
    default: '',
  },
});

// Update timestamp on save
studentRequestSchema.pre('save', function (next) {
  this.updatedAt = Date.now();
  next();
});

// Index for faster lookup
studentRequestSchema.index({ email: 1 });
studentRequestSchema.index({ rollNumber: 1 });
studentRequestSchema.index({ status: 1 });

module.exports = mongoose.model('StudentRequest', studentRequestSchema);