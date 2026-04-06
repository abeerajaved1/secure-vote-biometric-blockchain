const express = require('express');
const Voter = require('../models/Voter');
const Student = require('../models/Student');
const faceRecognitionService = require('../services/faceRecognitionService');
const blockchainService = require('../services/blockchainService');
const crypto = require('crypto');
const handBiometricService = require('../services/handBiometricService');

const router = express.Router();

// Flexible authentication middleware
const ensureAuthenticated = (req, res, next) => {
  if (req.user) return next();
  if (req.session && req.session.isAdmin) return next();
  if (req.session && req.session.passport && req.session.passport.user) return next();

  console.log('Auth failed. Session:', req.session, 'User:', req.user);
  return res.status(401).json({
    success: false,
    message: 'Authentication required. Please log in.'
  });
};



// ────────────────────────────────────────────────
//  GET stored face descriptor for verification
// ────────────────────────────────────────────────
router.get('/face/:email', ensureAuthenticated, async (req, res) => {
  const rawEmail = req.params.email;
  const normalized = rawEmail.toLowerCase().trim();

  console.log(`[FACE-GET] Requested: "${rawEmail}" → Normalized: "${normalized}"`);
  console.log(`[FACE-GET] Auth user: ${req.user?.email || 'none'} | Admin: ${!!req.session?.isAdmin}`);

  try {
    const voter = await Voter.findOne({
      email: { $regex: new RegExp(`^${normalized}$`, 'i') }   // case-insensitive exact match
    });

    if (!voter) {
      console.log(`[FACE-GET] ❌ No voter found for: ${normalized}`);
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }

    if (!voter.faceDescriptor || !Array.isArray(voter.faceDescriptor) || voter.faceDescriptor.length !== 128) {
      console.log(`[FACE-GET] ❌ No valid faceDescriptor for: ${normalized}`);
      return res.status(404).json({ 
        success: false, 
        message: 'No face biometric registered for this user' 
      });
    }

    console.log(`[FACE-GET] ✅ Success for: ${normalized}`);
    res.json({
      success: true,
      descriptor: voter.faceDescriptor
    });
  } catch (err) {
    console.error('[FACE-GET] Server error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ... rest of your file remains exactly the same (register-hand, register-face, status, etc.)

// ────────────────────────────────────────────────
//                  REGISTER HAND
// ────────────────────────────────────────────────
router.post('/register-hand', ensureAuthenticated, async (req, res) => {
  console.log('→ POST /register-hand | Body:', req.body);

  try {
    const { email, handDescriptor } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }

    const normalizedEmail = email.toLowerCase();

    // ────────────────────── STUDENT APPROVAL CHECK ──────────────────────
    const student = await Student.findOne({ email: normalizedEmail });
    if (!student) {
      return res.status(403).json({
        success: false,
        message: 'Your email is not registered as a student. Please submit a student request first.',
        action: 'request_access'
      });
    }
    if (!student.isApproved) {
      return res.status(403).json({
        success: false,
        message: 'Your student account is not yet approved by admin. Please wait for approval or contact support.',
        action: 'request_access'
      });
    }
    // ────────────────────────────────────────────────────────────────────────

    if (!handDescriptor || !Array.isArray(handDescriptor) || handDescriptor.length < 10) {
      return res.status(400).json({ 
        success: false, 
        message: 'Valid handDescriptor array (at least 10 values) is required' 
      });
    }

    const voter = await Voter.findOne({ email: normalizedEmail });

    if (!voter) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Calculate local hash (for quick comparison / fallback)
    const handHash = crypto.createHash('sha256')
      .update(JSON.stringify(handDescriptor.sort((a,b)=>a-b))) // sort for consistency
      .digest('hex');

    console.log(`Hand hash (local): ${handHash.substring(0,16)}...`);

    // ────────────────────── BLOCKCHAIN ATTEMPT ──────────────────────
    let blockchainResult = null;
    let blockchainError = null;

    try {
      const userAddress = blockchainService.generateUserAddress(normalizedEmail);

      console.log(`Storing hand on blockchain for address: ${userAddress}`);

      blockchainResult = await blockchainService.storeBiometricHash(
        userAddress,
        handDescriptor,
        1 // 1 = hand
      );

      console.log(`✓ Hand stored on-chain → Tx: ${blockchainResult.transactionHash}`);
      console.log(`  On-chain hash: ${blockchainResult.biometricHash?.substring(0,16)}...`);
    } catch (bcErr) {
      blockchainError = bcErr.message;
      console.error('❌ Blockchain hand storage failed:', bcErr.message);
      console.error('   Full error:', bcErr);
      // We continue anyway — blockchain is enhancement, not requirement
    }
    // ────────────────────────────────────────────────────────────────

    // Update voter document
    voter.handDescriptor = handDescriptor;
    voter.handHash = handHash;
    voter.biometricRegistered = true;

    if (blockchainResult?.transactionHash) {
      voter.onchainHash = blockchainResult.biometricHash || handHash;
      voter.onchainTx = blockchainResult.transactionHash;
      voter.blockchainVerified = true;
    } else {
      voter.blockchainVerified = false;
      voter.onchainHash = handHash;     // fallback to local hash
      voter.onchainTx = null;
    }

    voter.lastBiometricLogin = new Date();
    await voter.save();

    res.json({
      success: true,
      message: 'Hand registered successfully' + (blockchainError ? ' (blockchain sync failed)' : ''),
      blockchainVerified: voter.blockchainVerified,
      onchainTx: voter.onchainTx || null,
      onchainHash: voter.onchainHash || null,
      localHandHash: handHash
    });

  } catch (err) {
    console.error('Hand registration critical error:', err);
    res.status(500).json({
      success: false,
      message: 'Server error during hand registration',
      error: err.message
    });
  }
});

// ────────────────────────────────────────────────
//                  REGISTER FACE
// ────────────────────────────────────────────────
router.post('/register-face', ensureAuthenticated, async (req, res) => {
  console.log('→ POST /register-face | Body keys:', Object.keys(req.body));

  try {
    const { email, faceDescriptor } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }

    const normalizedEmail = email.toLowerCase();

    // ────────────────────── STUDENT APPROVAL CHECK ──────────────────────
    const student = await Student.findOne({ email: normalizedEmail });
    if (!student) {
      return res.status(403).json({
        success: false,
        message: 'Your email is not registered as a student. Please submit a student request first.',
        action: 'request_access'
      });
    }
    if (!student.isApproved) {
      return res.status(403).json({
        success: false,
        message: 'Your student account is not yet approved by admin. Please wait for approval or contact support.',
        action: 'request_access'
      });
    }
    // ────────────────────────────────────────────────────────────────────────

    const authenticatedEmail = req.user?.email || email;

    if (normalizedEmail !== authenticatedEmail?.toLowerCase() && !req.session?.isAdmin) {
      return res.status(403).json({ success: false, message: 'Email mismatch. Register your own account.' });
    }

    if (!faceDescriptor || !Array.isArray(faceDescriptor) || faceDescriptor.length !== 128) {
      return res.status(400).json({ 
        success: false, 
        message: 'Valid 128-float face descriptor array is required' 
      });
    }

    const voter = await Voter.findOne({ email: normalizedEmail });
    if (!voter) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (!voter.emailVerified) {
      return res.status(403).json({ success: false, message: 'Email must be verified first' });
    }

    // Basic quality check
    const avg = faceDescriptor.reduce((sum, val) => sum + Math.abs(val), 0) / 128;
    if (avg < 0.005 || avg > 0.9) {
      return res.status(400).json({ 
        success: false, 
        message: 'Poor face data quality. Please recapture in good lighting.' 
      });
    }

    const faceHash = crypto.createHash('sha256')
      .update(JSON.stringify(faceDescriptor))
      .digest('hex');

    console.log(`Face hash (local): ${faceHash.substring(0,16)}...`);

    // ────────────────────── BLOCKCHAIN ATTEMPT ──────────────────────
    let blockchainResult = null;
    let blockchainError = null;

    try {
      const userAddress = blockchainService.generateUserAddress(normalizedEmail);

      console.log(`Storing face on blockchain for address: ${userAddress}`);

      blockchainResult = await blockchainService.storeBiometricHash(
        userAddress,
        faceDescriptor,
        0 // 0 = face
      );

      console.log(`✓ Face stored on-chain → Tx: ${blockchainResult.transactionHash}`);
    } catch (bcErr) {
      blockchainError = bcErr.message;
      console.error('❌ Blockchain face storage failed:', bcErr.message);
      console.error('   Full error stack:', bcErr.stack?.substring(0, 300));
    }
    // ────────────────────────────────────────────────────────────────

    voter.faceDescriptor = faceDescriptor;
    voter.biometricHash = faceHash;
    voter.biometricRegistered = true;

    if (blockchainResult?.transactionHash) {
      voter.onchainHash = blockchainResult.biometricHash || faceHash;
      voter.onchainTx = blockchainResult.transactionHash;
      voter.blockchainVerified = true;
    } else {
      voter.blockchainVerified = false;
      voter.onchainHash = faceHash;
      voter.onchainTx = null;
    }

    voter.lastBiometricLogin = new Date();
    await voter.save();

    res.json({
      success: true,
      message: 'Face registered successfully' + (blockchainError ? ' (blockchain sync failed)' : ''),
      blockchainVerified: voter.blockchainVerified,
      onchainTx: voter.onchainTx || null,
      onchainHash: voter.onchainHash || null,
      localFaceHash: faceHash
    });

  } catch (error) {
    console.error('Face registration critical error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during face registration',
      error: error.message
    });
  }
});

// ────────────────────────────────────────────────
//             STATUS CHECK (unchanged)
// ────────────────────────────────────────────────
router.get('/status/:email', ensureAuthenticated, async (req, res) => {
  try {
    const { email } = req.params;
    const requestingEmail = req.user?.email || req.session?.adminUsername;

    if (email.toLowerCase() !== requestingEmail?.toLowerCase() && !req.session?.isAdmin) {
      return res.status(403).json({ success: false, message: 'Unauthorized access to this user’s status' });
    }

    const voter = await Voter.findOne({ email: email.toLowerCase() }).select(
      'emailVerified biometricRegistered blockchainVerified faceDescriptor handDescriptor onchainHash onchainTx lastBiometricLogin'
    );

    if (!voter) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({
      success: true,
      data: {
        emailVerified: voter.emailVerified,
        biometricRegistered: voter.biometricRegistered,
        blockchainVerified: voter.blockchainVerified,
        hasFace: !!voter.faceDescriptor,
        hasHand: !!voter.handDescriptor,
        onchainHash: voter.onchainHash || null,
        blockchainTx: voter.onchainTx || null,
        lastBiometricLogin: voter.lastBiometricLogin
      }
    });
  } catch (err) {
    console.error('Status check error:', err);
    res.status(500).json({ success: false, message: 'Server error while checking status' });
  }
});

module.exports = router;