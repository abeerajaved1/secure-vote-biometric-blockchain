const express = require('express');
const Voter = require('../models/Voter');
const router = express.Router();

router.post('/complete', async (req, res) => {
  try {
    const { email, faceDescriptor, onchainHash, onchainTx } = req.body;
    if (!email || !faceDescriptor) return res.status(400).json({ message: 'Missing data' });

    const voter = await Voter.findOne({ email });
    if (!voter) return res.status(404).json({ message: 'Not found' });

    voter.faceDescriptor = faceDescriptor;
    voter.emailVerified = true;
    if (onchainHash) voter.onchainHash = onchainHash;
    if (onchainTx) voter.onchainTx = onchainTx;
    await voter.save();

    res.json({ success: true, message: 'Profile completed!' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;