// services/adminService.js
const Department = require('../models/Department');
const ClassBatch = require('../models/ClassBatch');
const Student = require('../models/Student');
const Contestant = require('../models/Contestant');
const Election = require('../models/Election');
const Voter = require('../models/Voter');

class AdminService {
  // Department Services
  async createDepartment(data) {
    const existing = await Department.findOne({ 
      $or: [{ name: data.name }, { code: data.code.toUpperCase() }] 
    });
    
    if (existing) {
      throw new Error('Department with this name or code already exists');
    }

    const department = new Department({
      name: data.name,
      code: data.code.toUpperCase(),
      description: data.description
    });

    return await department.save();
  }

  // Student Services
  async validateStudentEmail(email) {
    // Updated to allow both Gmail and NUML emails
    const emailRegex = /^[a-zA-Z0-9._%+-]+@(gmail\.com|numl\.edu\.pk)$/;
    if (!emailRegex.test(email)) {
      throw new Error('Email must be a valid Gmail (@gmail.com) or NUML email (@numl.edu.pk)');
    }
    
    const existing = await Student.findOne({ email: email.toLowerCase() });
    if (existing) {
      throw new Error('Student with this email already exists');
    }
    
    return true;
  }

  async bulkImportStudents(studentsData, departmentId, classBatchId) {
    const processedStudents = studentsData.map(s => ({
      fullName: s.fullName,
      email: s.email.toLowerCase(),
      rollNumber: s.rollNumber.toUpperCase(),
      department: departmentId,
      classBatch: classBatchId,
      isApproved: true
    }));

    try {
      const result = await Student.insertMany(processedStudents, { ordered: false });
      
      // Also create/update Voter records for each student so they can login
      for (const student of result) {
        await this.ensureVoterExists(student);
      }
      
      return { count: result.length, students: result };
    } catch (error) {
      if (error.writeErrors) {
        const successful = error.insertedDocs || [];
        const failed = error.writeErrors.length;
        
        // Still ensure voters for successful inserts
        for (const student of successful) {
          await this.ensureVoterExists(student);
        }
        
        return { 
          count: successful.length, 
          failed,
          errors: error.writeErrors.map(e => e.errmsg)
        };
      }
      throw error;
    }
  }
  
  // Helper: Ensure a Voter record exists for a student
  async ensureVoterExists(student) {
    try {
      let voter = await Voter.findOne({ email: student.email });
      
      if (!voter) {
        // Create new voter record
        voter = new Voter({
          email: student.email,
          name: student.fullName,
          isApproved: student.isApproved, // Copy approval status
          department: student.department,
          emailVerified: false, // Will verify via Google login
        });
        await voter.save();
        console.log(`Created voter record for student: ${student.email}`);
      } else {
        // Update existing voter to match student approval
        if (voter.isApproved !== student.isApproved) {
          voter.isApproved = student.isApproved;
          voter.department = student.department; // Sync department
          await voter.save();
          console.log(`Updated voter approval for: ${student.email}`);
        }
      }
      
      // Link voter back to student if not already linked
      if (!student.voter) {
        student.voter = voter._id;
        await student.save();
      }
      
      return voter;
    } catch (err) {
      console.error(`Failed to ensure voter for ${student.email}:`, err.message);
      return null;
    }
  }

// services/adminService.js - getElectionResults function

async getElectionResults(electionId) {
  const election = await Election.findById(electionId)
    .populate('departments', 'name code');

  if (!election) {
    throw new Error('Election not found');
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

  // Also count voters who have voted in this election
  const votedCount = await Voter.countDocuments({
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

  // Calculate percentages
  Object.values(resultsByDepartment).forEach(dept => {
    dept.contestants.forEach(c => {
      c.percentage = dept.totalVotes > 0 
        ? ((c.voteCount / dept.totalVotes) * 100).toFixed(2)
        : 0;
    });
  });

  return {
    election,
    results: Object.values(resultsByDepartment),
    totalVotes: actualTotalVotes, // Use calculated value, not election.totalVotes
    totalStudents, // Properly count students
    votedStudents: votedCount, // Count who actually voted
    totalDepartments: election.departments.length
  };
}

  // Dashboard Stats - FIX: Include proper student counting
  async getDashboardStats() {
    const [
      totalDepartments,
      totalClasses,
      totalStudents,
      totalContestants,
      totalElections,
      activeElections,
      totalVoters,
      approvedVoters
    ] = await Promise.all([
      Department.countDocuments(),
      ClassBatch.countDocuments(),
      Student.countDocuments(),
      Contestant.countDocuments(),
      Election.countDocuments(),
      Election.countDocuments({ isActive: true }),
      Voter.countDocuments(),
      Voter.countDocuments({ isApproved: true })
    ]);

    // Get recent students with proper population
    const recentStudents = await Student.find()
      .populate('department', 'name code')
      .populate('classBatch', 'name batchYear semester')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    // FIX: Add debug info to help troubleshoot
    const studentsWithVoterLink = await Student.countDocuments({ voter: { $ne: null } });
    const studentsWithoutVoter = await Student.countDocuments({ voter: null });

    return {
      stats: {
        totalDepartments,
        totalClasses,
        totalStudents,
        totalContestants,
        totalElections,
        activeElections,
        totalVoters,
        approvedVoters,
        // Debug info
        studentsWithVoterLink,
        studentsWithoutVoter
      },
      recentStudents,
      debug: {
        message: 'If students show 0, check if students were actually added via admin panel',
        checkStudentModel: 'Student model expects: fullName, email, rollNumber, department, classBatch'
      }
    };
  }
}

module.exports = new AdminService();