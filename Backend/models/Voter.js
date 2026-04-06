// Backend/models/Voter.js
const mongoose = require('mongoose');

const voterSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,      // ← Critical: auto-converts to lowercase
      trim: true,           // ← Removes whitespace
      match: [
        /^[a-zA-Z0-9._%+-]+@(gmail\.com|numl\.edu\.pk)$/,
        'Only Gmail (@gmail.com) or NUML (@numl.edu.pk) emails are allowed',
      ],
    },

    googleId: {
      type: String,
      sparse: true, // allows null/undefined without unique constraint issues
    },

    // Email verification
    magicToken: String,
    magicExpires: Date,
    emailVerified: {
      type: Boolean,
      default: false,
    },

    // Biometric data
    faceDescriptor: {
      type: [Number],
      default: undefined, // better than null for arrays
    },

    handDescriptor: {
      type: [Number],
      default: null,
    },

    handHash: {
      type: String,
      default: null,
    },

    biometricHash: String,

    // Blockchain integration
    onchainHash: String,
    onchainTx: String,
    blockchainVerified: {
      type: Boolean,
      default: false,
    },

    // Biometric registration status
    biometricRegistered: {
      type: Boolean,
      default: false,
    },

    lastBiometricLogin: {
      type: Date,
    },

    // Student / Approval / Voting fields
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },

    hasVoted: {
      type: Boolean,
      default: false,
    },

    lastVoteTime: {
      type: Date,
      default: null,
    },

    isApproved: {
      type: Boolean,
      default: false,
    },

    // Optional: keep for future use if needed
    // fingerprintData: String,
  },
  {
    timestamps: true, // Automatically adds createdAt & updatedAt
  }
);

// ────────────────────────────────────────────────
// Indexes for performance
// ────────────────────────────────────────────────
voterSchema.index({ email: 1 });               // Fast lookup by email
voterSchema.index({ department: 1 });          // For department-based queries
voterSchema.index({ isApproved: 1 });          // Approval checks
voterSchema.index({ hasVoted: 1 });            // Voting status
voterSchema.index({ biometricRegistered: 1 }); // Biometric status queries

// Optional: compound index if you often query by email + approval
voterSchema.index({ email: 1, isApproved: 1 });

module.exports = mongoose.model('Voter', voterSchema);