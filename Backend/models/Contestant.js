// models/Contestant.js
const mongoose = require('mongoose');

const contestantSchema = new mongoose.Schema({
  fullName: { 
    type: String, 
    required: true,
    trim: true 
  },
  position: { 
    type: String, 
    required: true,
    enum: ['President', 'Vice President', 'General Secretary', 'Treasurer', 'Event Coordinator', 'Other']
  },
  department: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Department', 
    required: true 
  },
  photoUrl: { 
    type: String, 
    default: null 
  },
  manifesto: { 
    type: String, 
    default: '' 
  },
  election: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Election',
    required: true 
  },
  voteCount: { 
    type: Number, 
    default: 0 
  },
  isActive: { 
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

contestantSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

contestantSchema.pre(/^find/, function(next) {
  this.populate('department', 'name code')
      .populate('election', 'title status');
  next();
});

module.exports = mongoose.model('Contestant', contestantSchema);