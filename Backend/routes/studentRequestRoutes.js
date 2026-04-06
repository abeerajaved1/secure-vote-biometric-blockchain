// backend/routes/studentRequestRoutes.js
const express = require('express');
const router = express.Router();
const StudentRequest = require('../models/StudentRequest');
const Student = require('../models/Student');
const Voter = require('../models/Voter');
const { sendApprovalEmail } = require('../utils/sendApprovalEmail');

// Submit new request (student side)
router.post('/submit', async (req, res) => {
  try {
    const { fullName, rollNumber, department, classBatch, email } = req.body;

    if (!email || !fullName || !rollNumber || !department || !classBatch) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required (fullName, rollNumber, department, classBatch, email)'
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Prevent duplicate pending requests
    const existingRequest = await StudentRequest.findOne({
      email: normalizedEmail,
      status: 'pending'
    });
    if (existingRequest) {
      return res.status(400).json({
        success: false,
        message: 'You already have a pending request. Please wait for admin review.'
      });
    }

    // Check if already approved student
    const existingStudent = await Student.findOne({ rollNumber });
    if (existingStudent) {
      return res.status(400).json({
        success: false,
        message: 'This roll number is already registered and approved.'
      });
    }

    const request = new StudentRequest({
      fullName,
      rollNumber,
      department,
      classBatch,
      email: normalizedEmail,
      requestedBy: req.user?.email || normalizedEmail, // fallback to submitted email
      status: 'pending'
    });

    await request.save();

    res.json({
      success: true,
      message: 'Your student profile request has been submitted successfully. Admin will review it shortly.'
    });
  } catch (error) {
    console.error('Request submit error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while submitting request'
    });
  }
});

// Get all pending requests (admin only - add proper auth middleware later)
router.get('/pending', async (req, res) => {
  try {
    // TODO: Add real admin auth check here later
    const requests = await StudentRequest.find({ status: 'pending' })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, data: requests });
  } catch (error) {
    console.error('Fetch pending requests error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Approve request
router.post('/:id/approve', async (req, res) => {
  try {
    const request = await StudentRequest.findById(req.params.id);
    if (!request || request.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'Invalid or already processed request'
      });
    }

    const normalizedEmail = request.email.toLowerCase();

    // 1. Create or update Student record
    let student = await Student.findOne({ email: normalizedEmail });
    if (!student) {
      student = new Student({
        fullName: request.fullName,
        rollNumber: request.rollNumber,
        department: request.department,
        classBatch: request.classBatch,
        email: normalizedEmail,
        isApproved: true
      });
    } else {
      // Update if already exists (rare case)
      student.fullName = request.fullName;
      student.rollNumber = request.rollNumber;
      student.department = request.department;
      student.classBatch = request.classBatch;
      student.isApproved = true;
    }

    await student.save();

    // 2. Link and approve Voter if exists
    const voter = await Voter.findOne({ email: normalizedEmail });
    if (voter) {
      voter.isApproved = true;
      await voter.save();
    }

    // 3. Mark request as approved
    request.status = 'approved';
    await request.save();

    // 4. Send approval email
    await sendApprovalEmail(
      normalizedEmail,
      'approved',
      request.fullName
    );

    res.json({ success: true, message: 'Request approved and student profile activated' });
  } catch (error) {
    console.error('Approve request error:', error);
    res.status(500).json({ success: false, message: 'Server error during approval' });
  }
});

// Reject request
router.post('/:id/reject', async (req, res) => {
  try {
    const request = await StudentRequest.findById(req.params.id);
    if (!request || request.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'Invalid or already processed request'
      });
    }

    request.status = 'rejected';
    await request.save();

    // Send rejection email
    await sendApprovalEmail(
      request.email,
      'rejected',
      request.fullName
    );

    res.json({ success: true, message: 'Request rejected successfully' });
  } catch (error) {
    console.error('Reject request error:', error);
    res.status(500).json({ success: false, message: 'Server error during rejection' });
  }
});

module.exports = router;