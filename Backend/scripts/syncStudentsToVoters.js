// backend/scripts/syncStudentsToVoters.js
const mongoose = require('mongoose');
require('dotenv').config();

// Import ALL models (order matters - import dependencies first)
const Department = require('../models/Department');
const ClassBatch = require('../models/ClassBatch');
const Student = require('../models/Student');
const Voter = require('../models/Voter');

async function syncStudentsToVoters() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✓ Connected to MongoDB\n');

    // Find all approved students
    const students = await Student.find({ isApproved: true });
    console.log(`Found ${students.length} approved students\n`);

    let created = 0;
    let updated = 0;
    let failed = 0;
    let alreadyLinked = 0;

    for (const student of students) {
      try {
        let voter = await Voter.findOne({ email: student.email });
        
        if (!voter) {
          // Create new voter record
          voter = new Voter({
            email: student.email,
            name: student.fullName,
            isApproved: true,
            department: student.department,
            classBatch: student.classBatch,
            emailVerified: false,
          });
          await voter.save();
          created++;
          process.stdout.write(`[CREATED] ${student.email}\n`);
          
          // Link back to student
          student.voter = voter._id;
          await student.save();
        } else {
          // Voter exists - check if needs update
          let needsUpdate = false;
          
          if (!voter.isApproved) {
            voter.isApproved = true;
            needsUpdate = true;
            updated++;
          }
          
          if (!voter.department && student.department) {
            voter.department = student.department;
            needsUpdate = true;
          }

          if (needsUpdate) {
            await voter.save();
            process.stdout.write(`[UPDATED] ${student.email}\n`);
          } else {
            alreadyLinked++;
            process.stdout.write(`[OK] ${student.email}\n`);
          }
          
          // Ensure student has voter link
          if (!student.voter) {
            student.voter = voter._id;
            await student.save();
          }
        }
      } catch (err) {
        failed++;
        console.error(`[FAILED] ${student.email}:`, err.message);
      }
    }

    // Print summary
    console.log('\n========== SYNC SUMMARY ==========');
    console.log(`Total Students:    ${students.length}`);
    console.log(`Voters Created:    ${created}`);
    console.log(`Voters Updated:    ${updated}`);
    console.log(`Already Linked:    ${alreadyLinked}`);
    console.log(`Failed:            ${failed}`);
    console.log('==================================\n');

    // Show current counts
    const totalVoters = await Voter.countDocuments();
    const approvedVoters = await Voter.countDocuments({ isApproved: true });
    console.log(`Total Voters in DB: ${totalVoters}`);
    console.log(`Approved Voters:    ${approvedVoters}\n`);

    await mongoose.disconnect();
    console.log('✓ Disconnected from MongoDB');
    console.log('✓ Sync complete!');
    process.exit(0);
    
  } catch (err) {
    console.error('\n✗ Fatal error:', err.message);
    process.exit(1);
  }
}

// Run the sync
syncStudentsToVoters();