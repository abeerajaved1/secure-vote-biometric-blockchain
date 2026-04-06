// routes/adminRoutes.js
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const Department = require('../models/Department');
const ClassBatch = require('../models/ClassBatch');
const Student = require('../models/Student');
const Contestant = require('../models/Contestant');
const Election = require('../models/Election');
const Voter = require('../models/Voter');

// Admin credentials (in production, use environment variables and hashed passwords)
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

// Middleware to check if admin is authenticated
const requireAdminAuth = (req, res, next) => {
  if (req.session && req.session.isAdmin) {
    next();
  } else {
    res.status(401).json({ success: false, message: 'Admin authentication required' });
  }
};

// Admin Login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ 
        success: false, 
        message: 'Username and password required' 
      });
    }

    // Check credentials (in production, use bcrypt.compare)
    if (username !== ADMIN_USERNAME || password !== ADMIN_PASSWORD) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid credentials' 
      });
    }

    // Set session
    req.session.isAdmin = true;
    req.session.adminUsername = username;

    res.json({
      success: true,
      message: 'Login successful',
      data: { username }
    });
  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Admin Logout
router.post('/logout', requireAdminAuth, (req, res) => {
  req.session.destroy();
  res.json({ success: true, message: 'Logout successful' });
});

// Check auth status
router.get('/check-auth', (req, res) => {
  if (req.session && req.session.isAdmin) {
    res.json({ success: true, isAuthenticated: true, username: req.session.adminUsername });
  } else {
    res.json({ success: true, isAuthenticated: false });
  }
});

// ==================== DEPARTMENTS ====================

// Get all departments
router.get('/departments', requireAdminAuth, async (req, res) => {
  try {
    const departments = await Department.find().sort({ createdAt: -1 });
    res.json({ success: true, data: departments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Create department
router.post('/departments', requireAdminAuth, async (req, res) => {
  try {
    const { name, code, description } = req.body;
    
    const existing = await Department.findOne({ 
      $or: [{ name }, { code: code.toUpperCase() }] 
    });
    
    if (existing) {
      return res.status(400).json({ 
        success: false, 
        message: 'Department with this name or code already exists' 
      });
    }

    const department = new Department({
      name,
      code: code.toUpperCase(),
      description
    });

    await department.save();
    res.json({ success: true, data: department, message: 'Department created successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update department
router.put('/departments/:id', requireAdminAuth, async (req, res) => {
  try {
    const { name, code, description, isActive } = req.body;
    
    const department = await Department.findByIdAndUpdate(
      req.params.id,
      { name, code: code.toUpperCase(), description, isActive, updatedAt: Date.now() },
      { new: true }
    );

    if (!department) {
      return res.status(404).json({ success: false, message: 'Department not found' });
    }

    res.json({ success: true, data: department, message: 'Department updated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete department
router.delete('/departments/:id', requireAdminAuth, async (req, res) => {
  try {
    // Check if department has classes or students
    const classesCount = await ClassBatch.countDocuments({ department: req.params.id });
    const studentsCount = await Student.countDocuments({ department: req.params.id });
    
    if (classesCount > 0 || studentsCount > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete department with existing classes or students'
      });
    }

    await Department.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Department deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== CLASS BATCHES ====================

// Get classes by department
router.get('/classes', requireAdminAuth, async (req, res) => {
  try {
    const { departmentId } = req.query;
    const query = departmentId ? { department: departmentId } : {};
    const classes = await ClassBatch.find(query).sort({ createdAt: -1 });
    res.json({ success: true, data: classes });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Create class batch
router.post('/classes', requireAdminAuth, async (req, res) => {
  try {
    const { name, department, batchYear, semester, section } = req.body;
    
    const classBatch = new ClassBatch({
      name,
      department,
      batchYear,
      semester,
      section: section || 'A'
    });

    await classBatch.save();
    res.json({ success: true, data: classBatch, message: 'Class created successfully' });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ 
        success: false, 
        message: 'Class with these details already exists' 
      });
    }
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update class batch
router.put('/classes/:id', requireAdminAuth, async (req, res) => {
  try {
    const { name, batchYear, semester, section, isActive } = req.body;
    
    const classBatch = await ClassBatch.findByIdAndUpdate(
      req.params.id,
      { name, batchYear, semester, section, isActive, updatedAt: Date.now() },
      { new: true }
    );

    if (!classBatch) {
      return res.status(404).json({ success: false, message: 'Class not found' });
    }

    res.json({ success: true, data: classBatch, message: 'Class updated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete class batch
router.delete('/classes/:id', requireAdminAuth, async (req, res) => {
  try {
    const studentsCount = await Student.countDocuments({ classBatch: req.params.id });
    
    if (studentsCount > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete class with existing students'
      });
    }

    await ClassBatch.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Class deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== STUDENTS ====================

// Get students (with filtering)
router.get('/students', requireAdminAuth, async (req, res) => {
  try {
    const { departmentId, classId, search } = req.query;
    let query = {};
    
    if (departmentId) query.department = departmentId;
    if (classId) query.classBatch = classId;
    if (search) {
      query.$or = [
        { fullName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { rollNumber: { $regex: search, $options: 'i' } }
      ];
    }

    const students = await Student.find(query)
      .populate('department', 'name code')
      .populate('classBatch', 'name batchYear semester')
      .sort({ createdAt: -1 });

    res.json({ success: true, data: students });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// HELPER: Ensure voter exists for student
async function ensureVoterExists(student) {
  try {
    let voter = await Voter.findOne({ email: student.email });
    
    if (!voter) {
      // Create new voter record
      voter = new Voter({
        email: student.email,
        name: student.fullName,
        isApproved: student.isApproved !== false, // Default to true if not specified
        department: student.department,
        emailVerified: false, // Will verify via Google login
      });
      await voter.save();
      console.log(`[Voter Created] ${student.email}`);
    } else {
      // Update existing voter to match student approval
      let updated = false;
      if (voter.isApproved !== (student.isApproved !== false)) {
        voter.isApproved = student.isApproved !== false;
        updated = true;
      }
      if (!voter.department && student.department) {
        voter.department = student.department;
        updated = true;
      }
      if (updated) {
        await voter.save();
        console.log(`[Voter Updated] ${student.email}`);
      }
    }
    
    // Link voter back to student if not already linked
    if (!student.voter) {
      student.voter = voter._id;
      await student.save();
    }
    
    return voter;
  } catch (err) {
    console.error(`[Voter Error] ${student.email}:`, err.message);
    return null;
  }
}

// Add single student - FIX: Auto-create voter
router.post('/students', requireAdminAuth, async (req, res) => {
  try {
    const { fullName, email, rollNumber, department, classBatch } = req.body;
    
    const student = new Student({
      fullName,
      email: email.toLowerCase(),
      rollNumber: rollNumber.toUpperCase(),
      department,
      classBatch,
      isApproved: true
    });

    await student.save();
    
    // FIX: Create or update corresponding Voter record
    await ensureVoterExists(student);
    
    const populatedStudent = await Student.findById(student._id)
      .populate('department', 'name code')
      .populate('classBatch', 'name batchYear semester');

    res.json({ 
      success: true, 
      data: populatedStudent, 
      message: 'Student added successfully and voter account created' 
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ 
        success: false, 
        message: 'Student with this email or roll number already exists' 
      });
    }
    res.status(500).json({ success: false, message: error.message });
  }
});

// Bulk add students
router.post('/students/bulk', requireAdminAuth, async (req, res) => {
  try {
    const { students, department, classBatch } = req.body;
    
    const processedStudents = students.map(s => ({
      fullName: s.fullName,
      email: s.email.toLowerCase(),
      rollNumber: s.rollNumber.toUpperCase(),
      department,
      classBatch,
      isApproved: true
    }));

    const result = await Student.insertMany(processedStudents, { ordered: false });
    
    res.json({ 
      success: true, 
      count: result.length,
      message: `${result.length} students added successfully` 
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update student
router.put('/students/:id', requireAdminAuth, async (req, res) => {
  try {
    const { fullName, email, rollNumber, isApproved } = req.body;
    
    const student = await Student.findByIdAndUpdate(
      req.params.id,
      { fullName, email: email.toLowerCase(), rollNumber: rollNumber.toUpperCase(), isApproved, updatedAt: Date.now() },
      { new: true }
    ).populate('department', 'name code')
     .populate('classBatch', 'name batchYear semester');

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    res.json({ success: true, data: student, message: 'Student updated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete student
router.delete('/students/:id', requireAdminAuth, async (req, res) => {
  try {
    await Student.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Student deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== CONTESTANTS ====================

// Get contestants (by election or department)
router.get('/contestants', requireAdminAuth, async (req, res) => {
  try {
    const { electionId, departmentId } = req.query;
    let query = {};
    
    if (electionId) query.election = electionId;
    if (departmentId) query.department = departmentId;

    const contestants = await Contestant.find(query)
      .populate('department', 'name code')
      .populate('election', 'title status')
      .sort({ createdAt: -1 });

    res.json({ success: true, data: contestants });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Add contestant
router.post('/contestants', requireAdminAuth, async (req, res) => {
  try {
    const { fullName, position, department, manifesto, election, photoUrl } = req.body;
    
    const contestant = new Contestant({
      fullName,
      position,
      department,
      manifesto,
      election,
      photoUrl
    });

    await contestant.save();
    
    const populatedContestant = await Contestant.findById(contestant._id)
      .populate('department', 'name code')
      .populate('election', 'title status');

    res.json({ 
      success: true, 
      data: populatedContestant, 
      message: 'Contestant added successfully' 
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update contestant
router.put('/contestants/:id', requireAdminAuth, async (req, res) => {
  try {
    const { fullName, position, manifesto, photoUrl, isActive } = req.body;
    
    const contestant = await Contestant.findByIdAndUpdate(
      req.params.id,
      { fullName, position, manifesto, photoUrl, isActive, updatedAt: Date.now() },
      { new: true }
    ).populate('department', 'name code')
     .populate('election', 'title status');

    if (!contestant) {
      return res.status(404).json({ success: false, message: 'Contestant not found' });
    }

    res.json({ success: true, data: contestant, message: 'Contestant updated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete contestant
router.delete('/contestants/:id', requireAdminAuth, async (req, res) => {
  try {
    await Contestant.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Contestant deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== ELECTIONS ====================

// Get all elections
router.get('/elections', requireAdminAuth, async (req, res) => {
  try {
    const elections = await Election.find().sort({ createdAt: -1 });
    res.json({ success: true, data: elections });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Create election
router.post('/elections', requireAdminAuth, async (req, res) => {
  try {
    const { title, description, startDate, endDate, departments } = req.body;
    
    const election = new Election({
      title,
      description,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      departments,
      isActive: false
    });

    await election.save();
    res.json({ success: true, data: election, message: 'Election created successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update election
router.put('/elections/:id', requireAdminAuth, async (req, res) => {
  try {
    const { title, description, startDate, endDate, departments, isActive, status } = req.body;
    
    const election = await Election.findByIdAndUpdate(
      req.params.id,
      { 
        title, 
        description, 
        startDate: new Date(startDate), 
        endDate: new Date(endDate), 
        departments, 
        isActive, 
        status,
        updatedAt: Date.now() 
      },
      { new: true }
    );

    if (!election) {
      return res.status(404).json({ success: false, message: 'Election not found' });
    }

    res.json({ success: true, data: election, message: 'Election updated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Toggle election active status
router.patch('/elections/:id/toggle', requireAdminAuth, async (req, res) => {
  try {
    const election = await Election.findById(req.params.id);
    if (!election) {
      return res.status(404).json({ success: false, message: 'Election not found' });
    }

    election.isActive = !election.isActive;
    await election.save();

    res.json({ 
      success: true, 
      data: election, 
      message: `Election ${election.isActive ? 'activated' : 'deactivated'} successfully` 
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete election
router.delete('/elections/:id', requireAdminAuth, async (req, res) => {
  try {
    const contestantsCount = await Contestant.countDocuments({ election: req.params.id });
    
    if (contestantsCount > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete election with existing contestants'
      });
    }

    await Election.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Election deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== RESULTS & STATS ====================

// Get dashboard stats
router.get('/dashboard-stats', requireAdminAuth, async (req, res) => {
  try {
    const totalDepartments = await Department.countDocuments();
    const totalClasses = await ClassBatch.countDocuments();
    const totalStudents = await Student.countDocuments();
    const totalContestants = await Contestant.countDocuments();
    const totalElections = await Election.countDocuments();
    const activeElections = await Election.countDocuments({ isActive: true });

    // Get recent students
    const recentStudents = await Student.find()
      .populate('department', 'name code')
      .sort({ createdAt: -1 })
      .limit(5);

    res.json({
      success: true,
      data: {
        stats: {
          totalDepartments,
          totalClasses,
          totalStudents,
          totalContestants,
          totalElections,
          activeElections
        },
        recentStudents
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get election results - UPDATED WITH CORRECT CALCULATIONS
router.get('/results/:electionId', requireAdminAuth, async (req, res) => {
  try {
    const { electionId } = req.params;
    
    const election = await Election.findById(electionId)
      .populate('departments', 'name code');

    if (!election) {
      return res.status(404).json({ success: false, message: 'Election not found' });
    }

    // Get all contestants for this election with their vote counts
    const contestants = await Contestant.find({ election: electionId })
      .populate('department', 'name code')
      .sort({ voteCount: -1 });

    // Calculate ACTUAL total votes from contestants (not from election.totalVotes)
    const actualTotalVotes = contestants.reduce((sum, c) => sum + (c.voteCount || 0), 0);

    // Get departments included in this election
    const departmentIds = election.departments.map(d => d._id.toString());

    // Count approved students in these departments
    const totalStudents = await Student.countDocuments({
      department: { $in: departmentIds },
      isApproved: true
    });

    // Count voters who have voted in this election
    const votedStudents = await Voter.countDocuments({
      department: { $in: departmentIds },
      hasVoted: true
    });

    // Group by department
    const resultsByDepartment = {};
    
    contestants.forEach(c => {
      const deptId = c.department._id.toString();
      if (!resultsByDepartment[deptId]) {
        resultsByDepartment[deptId] = {
          department: c.department,
          contestants: [],
          totalVotes: 0
        };
      }
      resultsByDepartment[deptId].contestants.push(c);
      resultsByDepartment[deptId].totalVotes += (c.voteCount || 0);
    });

    // Calculate percentages for each contestant
    Object.values(resultsByDepartment).forEach(dept => {
      dept.contestants.forEach(c => {
        c.percentage = dept.totalVotes > 0 
          ? ((c.voteCount / dept.totalVotes) * 100).toFixed(2)
          : 0;
      });
    });

    return res.json({
      success: true,
      data: {
        election,
        results: Object.values(resultsByDepartment),
        totalVotes: actualTotalVotes,
        totalStudents,
        votedStudents,
        totalDepartments: election.departments.length
      }
    });

  } catch (error) {
    console.error('Get election results error:', error);
    return res.status(500).json({ 
      success: false, 
      message: 'Server error while fetching results' 
    });
  }
});

module.exports = router;