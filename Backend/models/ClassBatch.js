// models/ClassBatch.js
const mongoose = require('mongoose');

const classBatchSchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: true,
    trim: true 
  },
  department: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Department', 
    required: true 
  },
  batchYear: { 
    type: Number, 
    required: true 
  },
  semester: { 
    type: String, 
    enum: ['Fall', 'Spring', 'Summer'],
    required: true 
  },
  section: { 
    type: String, 
    default: 'A',
    uppercase: true 
  },
  isActive: { 
    type: Boolean, 
    default: true 
  },
  createdAt: { 
    type: Date, 
    default: Date.now 
  },
  updatedAt: { 
    type: Date, 
    default: Date.now 
  }
});

// Compound index to ensure unique class per department
classBatchSchema.index({ department: 1, name: 1, batchYear: 1, semester: 1, section: 1 }, { unique: true });

classBatchSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Populate department on find
classBatchSchema.pre(/^find/, function(next) {
  this.populate('department', 'name code');
  next();
});

module.exports = mongoose.model('ClassBatch', classBatchSchema);