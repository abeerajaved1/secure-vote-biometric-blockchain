// backend/routes/voteRouter.js
const express = require('express');
const router = express.Router();
const voteController = require('../controllers/voteController');

// Secure vote endpoints
router.post('/submit', voteController.submitVote);
router.get('/my-department', voteController.getMyDepartmentContestants);

// ← ADD THIS LINE (this was missing)
router.get('/my-department-results', voteController.getMyDepartmentResults);

module.exports = router;