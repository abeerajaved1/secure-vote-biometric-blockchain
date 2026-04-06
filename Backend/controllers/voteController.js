// backend/controllers/voteController.js
const Voter = require('../models/Voter');
const Contestant = require('../models/Contestant');
const Student = require('../models/Student');
const Election = require('../models/Election');
const ThreeFAVerificationService = require('../services/3faVerificationService');

// Helper to normalize descriptors to Float32Array
function normalizeDescriptor(descriptor) {
  if (!descriptor) return null;
  
  if (descriptor instanceof Float32Array) return descriptor;
  
  if (Array.isArray(descriptor)) {
    return new Float32Array(descriptor);
  }
  
  if (typeof descriptor === 'object') {
    const values = Object.values(descriptor).filter(v => typeof v === 'number');
    return new Float32Array(values);
  }
  
  return descriptor;
}

// Submit a vote (called after 3FA from frontend)
exports.submitVote = async (req, res) => {
  const startTime = Date.now(); // ← Start timing 3FA + vote

  try {
    const { contestantId, faceDescriptor, handDescriptor } = req.body;
    const voterEmail = req.user?.email?.toLowerCase();

    console.log('[Vote Submit] Request received:', {
      voterEmail,
      contestantId,
      liveFaceLength: faceDescriptor?.length,
      liveHandLength: handDescriptor?.length,
    });

    if (!voterEmail) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in again.',
      });
    }

    // 1. Find voter with biometric data
    const voter = await Voter.findOne({ email: voterEmail });
    if (!voter) {
      return res.status(404).json({
        success: false,
        message: 'Voter account not found.',
      });
    }

    // 2. Student approval check
    const student = await Student.findOne({ email: voterEmail });
    
    if (!student) {
      if (!voter.isApproved) {
        return res.status(403).json({
          success: false,
          message: 'Your profile is not yet approved by admin. Please submit a student request.',
          action: 'request_access',
        });
      }
    } else if (!student.isApproved) {
      return res.status(403).json({
        success: false,
        message: 'Your student profile is not yet approved by admin. Please wait for approval.',
        action: 'request_access',
      });
    }

    if (!voter.isApproved) {
      return res.status(403).json({
        success: false,
        message: 'Your account is not yet approved. Please wait for admin approval.',
        action: 'request_access',
      });
    }

    // 3. Already voted check
    if (voter.hasVoted) {
      return res.status(403).json({
        success: false,
        message: 'You have already cast your vote in this election.',
        alreadyVoted: true,  // ← ADDED: Flag for frontend
        action: 'view_results'
      });
    }

    // 4. Validate required biometric data
    if (!faceDescriptor || !handDescriptor) {
      return res.status(400).json({
        success: false,
        message: 'Face and hand descriptors are required for final vote verification.',
      });
    }

    // Normalize descriptors
    const normalizedLiveFace = normalizeDescriptor(faceDescriptor);
    const normalizedStoredFace = normalizeDescriptor(voter.faceDescriptor);
    const normalizedLiveHand = normalizeDescriptor(handDescriptor);
    const normalizedStoredHand = normalizeDescriptor(voter.handDescriptor);

    if (!normalizedStoredFace || !normalizedStoredHand) {
      return res.status(403).json({
        success: false,
        message: 'Biometric data not found. Please re-register your biometrics.',
        action: 'reregister',
      });
    }

    // 5. Perform real 3FA verification
    const verification = await ThreeFAVerificationService.verify({
      blinkConfirmed: true,
      faceDescriptor: normalizedLiveFace,
      storedFaceDescriptor: normalizedStoredFace,
      handDescriptor: normalizedLiveHand,
      storedHandDescriptor: normalizedStoredHand,
    });

    if (!verification.success) {
      return res.status(403).json({
        success: false,
        message: '3-Factor Authentication failed. Biometric verification did not match.',
        details: verification.details || { reason: 'Mismatch detected' },
      });
    }

    // 6. Find and validate contestant
    const contestant = await Contestant.findById(contestantId).populate('department');
    if (!contestant) {
      return res.status(404).json({
        success: false,
        message: 'Selected contestant not found.',
      });
    }

    // 7. Department match check
    const getDepartmentId = (deptField) => {
      if (!deptField) return null;
      if (typeof deptField === 'string') return deptField;
      if (deptField.toString && deptField.toString().length === 24) return deptField.toString();
      if (deptField._id) return deptField._id.toString();
      return deptField.toString();
    };

    const voterDeptId = getDepartmentId(student?.department) || getDepartmentId(voter?.department);
    const contestantDeptId = getDepartmentId(contestant.department?._id) || getDepartmentId(contestant.department);

    if (voterDeptId && contestantDeptId && voterDeptId !== contestantDeptId) {
      return res.status(403).json({
        success: false,
        message: 'You can only vote for candidates in your own department.',
      });
    }

    // 8. Record the vote
    contestant.voteCount = (contestant.voteCount || 0) + 1;
    await contestant.save();

    // 9. Mark voter as having voted
    voter.hasVoted = true;
    voter.lastVoteTime = new Date();
    await voter.save();

    const authDuration = ((Date.now() - startTime) / 1000).toFixed(2); // ← Authentication time in seconds

    console.log(`[Vote Submit] Vote recorded successfully for: ${voterEmail} | 3FA Time: ${authDuration}s`);

    return res.json({
      success: true,
      message: 'Vote recorded successfully. Thank you for voting!',
      authDuration: parseFloat(authDuration),   // ← Send time to frontend
      voteTime: new Date()
    });

  } catch (error) {
    console.error('Vote submission error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error while recording your vote. Please try again later.',
    });
  }
};

// ====================== UPDATED ENDPOINT ======================
// Get results ONLY for the voter's department (works for both active and completed elections)
exports.getMyDepartmentResults = async (req, res) => {
  try {
    const voterEmail = req.user?.email?.toLowerCase();
    if (!voterEmail) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    const voter = await Voter.findOne({ email: voterEmail });
    const student = await Student.findOne({ email: voterEmail });

    const departmentId = student?.department || voter?.department;
    if (!departmentId) {
      return res.status(400).json({ success: false, message: 'No department assigned.' });
    }

    // Check if user has voted
    const hasUserVoted = voter?.hasVoted || false;

    // Find election for this department (either active or completed - user has already voted)
    // If user has voted, we should show results regardless of election status
    let election = await Election.findOne({
      departments: departmentId,
      status: { $in: ['active', 'completed'] }  // ← CHANGED: Check both statuses
    });

    // If no active/completed, try to find any election for this department
    if (!election) {
      election = await Election.findOne({
        departments: departmentId
      }).sort({ endDate: -1 }); // Get most recent election
    }

    if (!election) {
      return res.json({
        success: true,
        data: { 
          message: 'No election found for your department.',
          contestants: [],
          totalVotes: 0,
          totalStudents: 0,
          hasVoted: hasUserVoted,
          resultsVisible: false
        }
      });
    }

    // Get contestants of THIS department only
    const contestants = await Contestant.find({
      election: election._id,
      department: departmentId
    }).populate('department', 'name code');

    const totalVotes = contestants.reduce((sum, c) => sum + (c.voteCount || 0), 0);

    return res.json({
      success: true,
      data: {
        election: {
          _id: election._id,
          title: election.title,
          startDate: election.startDate,
          endDate: election.endDate,
          status: election.status  // ← Return status so frontend knows
        },
        departmentName: contestants[0]?.department?.name || 'Your Department',
       contestants: contestants.map(c => ({
  fullName: c.fullName,
  position: c.position,
  votes: c.voteCount || 0,  // ← Now matches what ResultsCharts expects
})),
                totalVotes: totalVotes,
        votedStudents: totalVotes,   // ← Add this for ResultsCharts compatibility
        totalStudents: await Student.countDocuments({ department: departmentId, isApproved: true }),
        hasVoted: hasUserVoted,  // ← Tell frontend user has voted
        resultsVisible: hasUserVoted || election.status === 'completed'  // ← Results visible if voted OR election completed
      }
    });

  } catch (error) {
    console.error('Get department results error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error while fetching results.'
    });
  }
};

// Get contestants for the voter's department (existing)
exports.getMyDepartmentContestants = async (req, res) => {
  try {
    const voterEmail = req.user?.email?.toLowerCase();
    if (!voterEmail) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    const voter = await Voter.findOne({ email: voterEmail });
    if (!voter) {
      return res.status(404).json({ success: false, message: 'Voter account not found.' });
    }

    const student = await Student.findOne({ email: voterEmail });
    
    // Check if already voted - ADDED this check early
    if (voter?.hasVoted) {
      return res.status(403).json({
        success: false,
        message: 'You have already cast your vote in this election.',
        alreadyVoted: true,  // ← ADDED: Flag for frontend
        action: 'view_results'
      });
    }
    
    const isStudentApproved = student ? student.isApproved : false;
    const isVoterApproved = voter.isApproved;
    
    if (!isStudentApproved && !isVoterApproved) {
      return res.status(403).json({
        success: false,
        message: 'Your profile is not yet approved by admin. Please submit a student request.',
        action: 'request_access',
      });
    }

    const departmentId = student?.department || voter?.department;
    
    if (!departmentId) {
      return res.status(400).json({
        success: false,
        message: 'No department assigned to your profile. Please contact admin.',
      });
    }

    const activeElection = await Election.findOne({
      departments: departmentId,
      isActive: true,
      status: 'active',
      startDate: { $lte: new Date() },
      endDate: { $gte: new Date() }
    });

    const contestants = await Contestant.find({ 
      department: departmentId,
      isActive: true 
    })
      .select('fullName position voteCount photoUrl manifesto department')
      .populate('department', 'name code')
      .lean();

    return res.json({
      success: true,
      data: contestants,
      election: activeElection ? {
        _id: activeElection._id,
        title: activeElection.title,
        startDate: activeElection.startDate,
        endDate: activeElection.endDate
      } : null,
      approved: true,
      department: departmentId
    });
  } catch (error) {
    console.error('Get contestants error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error while fetching candidates.',
    });
  }
};

// At the bottom of voteController.js
// ====================== CLEAN EXPORTS ======================
module.exports = {
  submitVote: exports.submitVote,
  getMyDepartmentContestants: exports.getMyDepartmentContestants,
  getMyDepartmentResults: exports.getMyDepartmentResults,
};