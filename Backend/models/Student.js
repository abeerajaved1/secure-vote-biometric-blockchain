// models/Student.js
const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema({
  fullName: { 
    type: String, 
    required: true,
    trim: true 
  },
 // NEW (copy-paste this)
email: { 
  type: String, 
  required: true, 
  unique: true,
  lowercase: true,
  trim: true,
  match: [/^[a-zA-Z0-9._%+-]+@(gmail\.com|numl\.edu\.pk)$/, 
          'Only Gmail (@gmail.com) or NUML (@numl.edu.pk) emails are allowed']
},
  rollNumber: { 
    type: String, 
    required: true, 
    unique: true,
    uppercase: true,
    trim: true 
  },
  department: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Department', 
    required: true 
  },
  classBatch: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'ClassBatch', 
    required: true 
  },
  voter: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Voter',
    default: null 
  },
  isApproved: { 
    type: Boolean, 
    default: true 
  },
  addedBy: {
    type: String,
    default: 'admin'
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

// Index for faster queries
studentSchema.index({ department: 1, classBatch: 1 });
studentSchema.index({ email: 1 });

studentSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Auto-populate references
studentSchema.pre(/^find/, function(next) {
  this.populate('department', 'name code')
      .populate('classBatch', 'name batchYear semester section');
  next();
});

module.exports = mongoose.model('Student', studentSchema);