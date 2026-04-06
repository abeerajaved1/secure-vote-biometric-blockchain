// routes/biometricAuthRoutes.js
const express = require('express');
const multer = require('multer');
const Voter = require('../models/Voter');
const faceRecognitionService = require('../services/faceRecognitionService');
const blockchainService = require('../services/blockchainService');
const handBiometricService = require('../services/handBiometricService');

const router = express.Router();

// Configure multer for face image uploads
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files allowed'), false);
  }
});

// ────────────────────────────────────────────────
// NEW: Hand re-verification for VOTING (NO BLOCKCHAIN - local only)
// Use this during vote casting, NOT for login
// ────────────────────────────────────────────────
router.post('/verify-hand-for-vote', async (req, res) => {
  try {
    const { email, handDescriptor } = req.body;

    if (!email || !handDescriptor || !Array.isArray(handDescriptor)) {
      return res.status(400).json({
        success: false,
        message: 'Email and valid hand descriptor array are required'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const voter = await Voter.findOne({ email: normalizedEmail });

    if (!voter) {
      return res.status(404).json({ success: false, message: 'Voter not found' });
    }

    if (!voter.emailVerified) {
      return res.status(403).json({ success: false, message: 'Email must be verified first' });
    }

    if (!voter.biometricRegistered || !voter.handDescriptor) {
      return res.status(403).json({ 
        success: false, 
        message: 'Hand biometrics not registered. Please register first.' 
      });
    }

    // ── ONLY LOCAL COMPARISON ─ NO BLOCKCHAIN ─────────────────
    const comparison = handBiometricService.compare(
      handDescriptor, 
      voter.handDescriptor,
      0.30  // relaxed threshold for live capture variance
    );

    if (!comparison.match) {
      return res.status(401).json({
        success: false,
        message: 'Hand verification failed - did not match stored data',
        similarity: comparison.similarity,
        distance: comparison.distance,
        tip: 'Try again with better hand positioning and lighting'
      });
    }

    // Success - update last login time but DON'T require blockchain
    voter.lastBiometricLogin = new Date();
    await voter.save();

    return res.json({
      success: true,
      message: 'Hand re-verified successfully (local match)',
      data: {
        similarity: comparison.similarity,
        distance: comparison.distance,
        threshold: 0.30,
        blockchainSkipped: true,
        lastBiometricLogin: voter.lastBiometricLogin
      }
    });

  } catch (error) {
    console.error('Hand re-verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during hand re-verification',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// ────────────────────────────────────────────────
// NEW: Face re-verification for VOTING (NO BLOCKCHAIN - local only)
// Use this during vote casting, NOT for login
// ────────────────────────────────────────────────
router.post('/verify-face-for-vote', upload.single('faceImage'), async (req, res) => {
  try {
    const { email } = req.body;

    if (!email || !req.file) {
      return res.status(400).json({
        success: false,
        message: 'Email and face image are required'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const voter = await Voter.findOne({ email: normalizedEmail });

    if (!voter) {
      return res.status(404).json({ success: false, message: 'Voter not found' });
    }

    if (!voter.emailVerified) {
      return res.status(403).json({ success: false, message: 'Email must be verified first' });
    }

    if (!voter.biometricRegistered || !voter.faceDescriptor) {
      return res.status(403).json({ 
        success: false, 
        message: 'Face biometrics not registered. Please register first.' 
      });
    }

    // Detect face from uploaded image
    const faceData = await faceRecognitionService.detectFace(req.file.buffer);
    if (!faceData.success) {
      return res.status(400).json({
        success: false,
        message: 'Face detection failed',
        error: faceData.error || 'Unknown detection error'
      });
    }

    // Compare descriptors - LOCAL ONLY, NO BLOCKCHAIN
    const comparison = await faceRecognitionService.compareFaces(
      faceData.descriptor,
      voter.faceDescriptor
    );

    if (!comparison.match) {
      return res.status(401).json({
        success: false,
        message: 'Face verification failed - did not match stored data',
        similarity: comparison.similarity,
        threshold: comparison.threshold || 'unknown',
        tip: 'Try again with better lighting and face position'
      });
    }

    // Success - update last login time
    voter.lastBiometricLogin = new Date();
    await voter.save();

    return res.json({
      success: true,
      message: 'Face re-verified successfully (local match)',
      data: {
        similarity: comparison.similarity,
        threshold: comparison.threshold,
        blockchainSkipped: true,
        lastBiometricLogin: voter.lastBiometricLogin
      }
    });

  } catch (error) {
    console.error('Face re-verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during face re-verification',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// ────────────────────────────────────────────────
// Login with facial recognition (WITH BLOCKCHAIN - for initial login)
// ────────────────────────────────────────────────
router.post('/login-face', upload.single('faceImage'), async (req, res) => {
  try {
    const { email } = req.body;

    if (!email || !req.file) {
      return res.status(400).json({
        success: false,
        message: 'Email and face image are required'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const voter = await Voter.findOne({ email: normalizedEmail });

    if (!voter) return res.status(404).json({ success: false, message: 'Voter not found' });

    if (!voter.emailVerified) {
      return res.status(403).json({ success: false, message: 'Email must be verified first' });
    }

    if (!voter.biometricRegistered || !voter.faceDescriptor) {
      return res.status(403).json({ success: false, message: 'Facial biometrics not registered' });
    }

    // Detect face from uploaded image
    const faceData = await faceRecognitionService.detectFace(req.file.buffer);
    if (!faceData.success) {
      return res.status(400).json({
        success: false,
        message: 'Face detection failed',
        error: faceData.error || 'Unknown detection error'
      });
    }

    // Compare descriptors
    const comparison = await faceRecognitionService.compareFaces(
      faceData.descriptor,
      voter.faceDescriptor
    );

    if (!comparison.match) {
      return res.status(401).json({
        success: false,
        message: 'Face recognition failed - identity not verified',
        similarity: comparison.similarity,
        threshold: comparison.threshold || 'unknown'
      });
    }

    // Blockchain verification (mandatory for login)
    const userAddress = blockchainService.generateUserAddress(normalizedEmail);
    const bcVerify = await blockchainService.verifyBiometricHash(
      userAddress,
      faceData.descriptor,
      0 // 0 = face
    );

    if (!bcVerify.verified) {
      return res.status(401).json({
        success: false,
        message: 'Blockchain verification failed (face)',
        blockchainDetails: bcVerify
      });
    }

    // Success path
    voter.lastBiometricLogin = new Date();
    await voter.save();

    req.login(voter, (err) => {
      if (err) {
        console.error('Session login error:', err);
        return res.status(500).json({ success: false, message: 'Session creation failed' });
      }

      return res.json({
        success: true,
        message: 'Facial recognition login successful',
        data: {
          user: {
            id: voter._id,
            name: voter.name,
            email: voter.email,
            emailVerified: voter.emailVerified,
            biometricRegistered: voter.biometricRegistered,
            blockchainVerified: voter.blockchainVerified
          },
          faceSimilarity: comparison.similarity,
          blockchainVerified: true,
          loginTime: voter.lastBiometricLogin
        }
      });
    });
  } catch (error) {
    console.error('Face login error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during facial login',
      error: error.message
    });
  }
});

// ────────────────────────────────────────────────
// Login with hand biometric (WITH BLOCKCHAIN - for initial login)
// ────────────────────────────────────────────────
router.post('/login-hand', async (req, res) => {
  try {
    const { email, handDescriptor } = req.body;

    if (!email || !handDescriptor || !Array.isArray(handDescriptor)) {
      return res.status(400).json({
        success: false,
        message: 'Email and valid hand descriptor array are required'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const voter = await Voter.findOne({ email: normalizedEmail });

    if (!voter) return res.status(404).json({ success: false, message: 'Voter not found' });

    if (!voter.emailVerified) {
      return res.status(403).json({ success: false, message: 'Email must be verified first' });
    }

    if (!voter.biometricRegistered || !voter.handDescriptor) {
      return res.status(403).json({ success: false, message: 'Hand biometrics not registered' });
    }

    // Local similarity check (mandatory)
    const comparison = handBiometricService.compare(handDescriptor, voter.handDescriptor);

    if (!comparison.match) {
      return res.status(401).json({
        success: false,
        message: 'Hand biometric verification failed (local check)',
        similarity: comparison.similarity,
        distance: comparison.distance
      });
    }

    // Blockchain verification (mandatory for login)
    const userAddress = blockchainService.generateUserAddress(normalizedEmail);
    const bcVerify = await blockchainService.verifyBiometricHash(
      userAddress,
      handDescriptor,
      1 // 1 = hand
    );

    if (!bcVerify.verified) {
      return res.status(401).json({
        success: false,
        message: 'Blockchain verification failed (hand)',
        blockchainDetails: bcVerify
      });
    }

    // Success path
    voter.lastBiometricLogin = new Date();
    await voter.save();

    req.login(voter, (err) => {
      if (err) {
        console.error('Session login error:', err);
        return res.status(500).json({ success: false, message: 'Session creation failed' });
      }

      return res.json({
        success: true,
        message: 'Hand biometric login successful',
        data: {
          user: {
            id: voter._id,
            name: voter.name,
            email: voter.email,
            emailVerified: voter.emailVerified,
            biometricRegistered: voter.biometricRegistered,
            blockchainVerified: voter.blockchainVerified
          },
          handSimilarity: comparison.similarity,
          handDistance: comparison.distance,
          blockchainVerified: true,
          loginTime: voter.lastBiometricLogin
        }
      });
    });
  } catch (error) {
    console.error('Hand login error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during hand login',
      errorDetail: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// ────────────────────────────────────────────────
// Multi-factor biometric login (face + hand) WITH BLOCKCHAIN
// ────────────────────────────────────────────────
router.post('/login-biometric', upload.single('faceImage'), async (req, res) => {
  try {
    const { email, handDescriptor } = req.body;

    if (!email || !req.file) {
      return res.status(400).json({
        success: false,
        message: 'Email and face image are required for multi-factor login'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const voter = await Voter.findOne({ email: normalizedEmail });

    if (!voter) return res.status(404).json({ success: false, message: 'Voter not found' });

    if (!voter.emailVerified) {
      return res.status(403).json({ success: false, message: 'Email must be verified' });
    }

    if (!voter.biometricRegistered) {
      return res.status(403).json({ success: false, message: 'Biometrics not registered' });
    }

    const results = {
      face: { passed: false, similarity: null },
      hand: { passed: false, similarity: null, distance: null },
      blockchain: { passed: false }
    };

    // ── Face check ────────────────────────────────────────
    let faceData;
    if (voter.faceDescriptor) {
      faceData = await faceRecognitionService.detectFace(req.file.buffer);
      if (faceData.success) {
        const faceComp = await faceRecognitionService.compareFaces(
          faceData.descriptor,
          voter.faceDescriptor
        );
        results.face = {
          passed: faceComp.match,
          similarity: faceComp.similarity
        };
      }
    }

    // ── Hand check ────────────────────────────────────────
    if (voter.handDescriptor && handDescriptor && Array.isArray(handDescriptor)) {
      const handComp = handBiometricService.compare(handDescriptor, voter.handDescriptor);
      results.hand = {
        passed: handComp.match,
        similarity: handComp.similarity,
        distance: handComp.distance
      };
    }

    // ── Blockchain check (at least one biometric must pass + blockchain) ──
    const userAddress = blockchainService.generateUserAddress(normalizedEmail);
    let bcPassed = false;

    if (results.face.passed) {
      const bcFace = await blockchainService.verifyBiometricHash(userAddress, faceData.descriptor, 0);
      bcPassed = bcFace.verified;
    } else if (results.hand.passed) {
      const bcHand = await blockchainService.verifyBiometricHash(userAddress, handDescriptor, 1);
      bcPassed = bcHand.verified;
    }

    results.blockchain.passed = bcPassed;

    if (! (results.face.passed || results.hand.passed) || !bcPassed) {
      return res.status(401).json({
        success: false,
        message: 'Multi-factor biometric authentication failed',
        results
      });
    }

    // Success path
    voter.lastBiometricLogin = new Date();
    await voter.save();

    req.login(voter, (err) => {
      if (err) {
        console.error('Session login error:', err);
        return res.status(500).json({ success: false, message: 'Session creation failed' });
      }

      res.json({
        success: true,
        message: 'Multi-factor biometric login successful',
        data: {
          user: {
            id: voter._id,
            name: voter.name,
            email: voter.email,
            emailVerified: voter.emailVerified,
            biometricRegistered: voter.biometricRegistered,
            blockchainVerified: voter.blockchainVerified
          },
          results,
          loginTime: voter.lastBiometricLogin
        }
      });
    });
  } catch (error) {
    console.error('Multi-biometric login error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during multi-factor login',
      error: error.message
    });
  }
});

// ────────────────────────────────────────────────
// Get login history
// ────────────────────────────────────────────────
router.get('/history/:email', async (req, res) => {
  try {
    const email = req.params.email.trim().toLowerCase();

    const voter = await Voter.findOne({ email }).select(
      'lastBiometricLogin biometricRegistered blockchainVerified onchainTx onchainHash'
    );

    if (!voter) {
      return res.status(404).json({ success: false, message: 'Voter not found' });
    }

    res.json({
      success: true,
      data: {
        lastBiometricLogin: voter.lastBiometricLogin,
        biometricRegistered: voter.biometricRegistered,
        blockchainVerified: voter.blockchainVerified,
        onchainHash: voter.onchainHash || null,
        onchainTx: voter.onchainTx || null
      }
    });
  } catch (error) {
    console.error('Login history fetch error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;