// src/components/VotePageWith3FA.jsx
import React, { useState, useEffect } from 'react';
import FaceCapture from './FaceCapture';
import FingerprintCapture from './FingerprintCapture';
import voteApi from '../services/voteApi';
import { useNavigate } from 'react-router-dom';
import ResultsCharts from './Admin/ResultsCharts';

export default function VotePageWith3FA() {
  const [step, setStep] = useState(1);
  const [userEmail, setUserEmail] = useState('');
  const [userData, setUserData] = useState(null);
  const [contestants, setContestants] = useState([]);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [voting, setVoting] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [approvalError, setApprovalError] = useState(null);

  // Store live biometric descriptors - CRITICAL: These must persist through re-renders
  const [faceDesc, setFaceDesc] = useState(null);
  const [handDesc, setHandDesc] = useState(null);
  
  // Track verification completion explicitly
  const [faceVerified, setFaceVerified] = useState(false);
  const [handVerified, setHandVerified] = useState(false);

  // === NEW STATES FOR YOUR TWO REQUIREMENTS ===
  const [authStartTime, setAuthStartTime] = useState(null);
  const [authDuration, setAuthDuration] = useState(0);
  const [showResults, setShowResults] = useState(false);
  const [departmentResults, setDepartmentResults] = useState(null);
  
  // === NEW: Track if user already voted (for showing results on revisit) ===
  const [hasAlreadyVoted, setHasAlreadyVoted] = useState(false);
  const [checkingVoteStatus, setCheckingVoteStatus] = useState(true);

  const navigate = useNavigate();

  // Fetch logged-in user
  useEffect(() => {
    const fetchUser = async () => {
      try {
        setLoading(true);
        const res = await voteApi.get('/auth/me');
        if (res.data.user) {
          setUserEmail(res.data.user.email);
          setUserData(res.data.user);
          console.log('[VotePage] User loaded:', res.data.user.email);
          setAuthStartTime(Date.now()); // Start 3FA timing
        } else {
          setError('Please login first');
          navigate('/login');
        }
      } catch (err) {
        console.error('Auth error:', err);
        setError('Session expired. Please login again.');
        navigate('/login');
      } finally {
        setLoading(false);
      }
    };
    fetchUser();
  }, [navigate]);

  // === NEW: Check if user already voted on page load ===
  useEffect(() => {
    if (!userEmail) return;
    
    const checkIfAlreadyVoted = async () => {
      try {
        setCheckingVoteStatus(true);
        // Try to fetch contestants - if 403 with "already cast your vote", user has voted
        await voteApi.get('/vote/my-department');
        // If successful, user hasn't voted yet
        setHasAlreadyVoted(false);
      } catch (err) {
        const msg = err.response?.data?.message || '';
        if (err.response?.status === 403 && msg.includes('already cast your vote')) {
          console.log('[VotePage] User already voted, fetching results...');
          setHasAlreadyVoted(true);
          // Automatically fetch and show results
          await fetchDepartmentResults();
        }
      } finally {
        setCheckingVoteStatus(false);
      }
    };
    
    checkIfAlreadyVoted();
  }, [userEmail]);

  // Load contestants when we reach voting step
  useEffect(() => {
    if (step === 3 && userEmail && !hasAlreadyVoted) {
      fetchContestants();
    }
  }, [step, userEmail, hasAlreadyVoted]);

  const fetchContestants = async () => {
    try {
      setApprovalError(null);
      setError('');
      console.log('[VotePage] Fetching contestants...');
      const res = await voteApi.get('/vote/my-department');
      console.log('[VotePage] Contestants loaded:', res.data.data?.length || 0);
      setContestants(res.data.data || []);
    } catch (err) {
      console.error('Failed to load contestants:', err);
      if (err.response?.status === 403) {
        const msg = err.response.data.message || '';
        if (msg.includes('already cast your vote')) {
          setHasAlreadyVoted(true);
          await fetchDepartmentResults();
        } else {
          setApprovalError(err.response.data.message || 'You need admin approval to vote.');
        }
      } else {
        setError('Failed to load candidates: ' + (err.response?.data?.message || err.message));
      }
    }
  };

  // === NEW FUNCTION: Get only user's department results ===
  // === IMPROVED: Get only user's department results ===
const fetchDepartmentResults = async () => {
  try {
    console.log('[VotePage] Fetching department results...');
    
    const res = await voteApi.get('/vote/my-department-results');
    
    if (res.data.success && res.data.data) {
      const results = res.data.data;
      
      // Make sure ResultsCharts gets the expected prop names
      const formattedResults = {
        ...results,
        votedStudents: results.totalVotes || 0,   // ← Important for ResultsCharts
      };
      
      setDepartmentResults(formattedResults);
      setShowResults(true);
      console.log('[VotePage] Results loaded successfully:', formattedResults);
    }
  } catch (err) {
    console.error('Failed to load department results:', err);
    
    if (err.response?.status === 404) {
      console.error('❌ Route /my-department-results not found. Check voteRouter.js');
      setError('Results endpoint not configured on server.');
    } else if (err.response?.status === 403) {
      console.log('User not authorized for results');
    } else {
      setError('Failed to load results. Please try again.');
    }
  }
};

  // Called when FaceCapture succeeds
  const handleFaceSuccess = (descriptor) => {
    console.log('[VotePage] Face verification success, descriptor:', descriptor ? 'present' : 'missing');
    setFaceDesc(descriptor);
    setFaceVerified(true);
    setError(''); // Clear any previous errors
    
    // Move to step 2 after delay to show success
    setTimeout(() => {
      setStep(2);
    }, 1500);
  };

  // Called when FingerprintCapture succeeds
  const handleHandSuccess = (descriptor) => {
    console.log('[VotePage] Hand verification success, descriptor:', descriptor ? 'present' : 'missing');
    setHandDesc(descriptor);
    setHandVerified(true);
    setError(''); // Clear any previous errors
    
    // === CALCULATE AUTHENTICATION TIME ===
    const duration = ((Date.now() - authStartTime) / 1000).toFixed(2);
    setAuthDuration(parseFloat(duration));
    console.log(`[VotePage] 3FA completed in ${duration} seconds`);
    
    // Move to step 3 after delay
    setTimeout(() => {
      setStep(3);
    }, 1500);
  };

  const handleVote = async () => {
    if (!selectedCandidate) {
      setError('Please select a candidate first');
      return;
    }

    if (!faceDesc || !handDesc) {
      setError('Biometric verification incomplete. Please go back and complete both steps.');
      return;
    }

    setVoting(true);
    setError('');
    setSuccessMessage('');
    setApprovalError(null);

    try {
      console.log('[VotePage] Submitting vote with descriptors:', {
        face: faceDesc ? 'present' : 'missing',
        hand: handDesc ? 'present' : 'missing'
      });
      
      const res = await voteApi.post('/vote/submit', {
        contestantId: selectedCandidate,
        faceDescriptor: faceDesc,
        handDescriptor: handDesc,
      });

      if (res.data.success) {
        setSuccessMessage(`Vote recorded successfully! 3FA completed in ${authDuration} seconds.`);
        setHasAlreadyVoted(true); // Mark as voted
        // === NEW: Show department results after vote ===
        setTimeout(() => {
          fetchDepartmentResults();
        }, 1800);
      }
    } catch (err) {
      console.error('Vote error:', err);
      const msg = err.response?.data?.message || 'Failed to cast vote';
      if (err.response?.status === 403) {
        setApprovalError(msg);
      } else {
        setError(msg);
      }
    } finally {
      setVoting(false);
    }
  };

  // Debug logging
  useEffect(() => {
    console.log('[VotePage] State update:', {
      step,
      faceVerified,
      handVerified,
      faceDesc: faceDesc ? 'present' : 'missing',
      handDesc: handDesc ? 'present' : 'missing',
      selectedCandidate,
      hasAlreadyVoted,
      showResults
    });
  }, [step, faceVerified, handVerified, faceDesc, handDesc, selectedCandidate, hasAlreadyVoted, showResults]);

  if (loading || checkingVoteStatus) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="relative w-16 h-16">
            <div className="absolute inset-0 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
            <div className="absolute inset-2 border-4 border-teal-200 border-b-teal-500 rounded-full animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }}></div>
          </div>
          <p className="text-slate-600 font-medium animate-pulse">Preparing secure voting...</p>
        </div>
      </div>
    );
  }

  const getStepIcon = (num) => {
    const icons = {
      1: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z",
      2: "M7 11.5V14m0-2.5v-6a1.5 1.5 0 113 0m-3 6a1.5 1.5 0 00-3 0v2a7.5 7.5 0 0015 0v-5a1.5 1.5 0 00-3 0m-6-3V11m0-5.5v-1a1.5 1.5 0 013 0v1m0 0V11m0-5.5a1.5 1.5 0 013 0v3m0 0V11",
      3: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"
    };
    return icons[num];
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800 pb-20">
      {/* Navbar */}
      <nav className="bg-white/80 backdrop-blur-md border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate("/")}>
              <div className="w-10 h-10 bg-gradient-to-br from-indigo-600 to-teal-500 rounded-xl flex items-center justify-center shadow-lg">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <span className="text-xl font-bold bg-gradient-to-r from-indigo-700 to-teal-600 bg-clip-text text-transparent">
                SecureVote
              </span>
            </div>
            <div className="flex items-center gap-4">
              {userEmail && (
                <div className="flex items-center gap-2 px-3 py-1.5 bg-indigo-50 rounded-full border border-indigo-100">
                  <div className="w-6 h-6 bg-gradient-to-br from-indigo-500 to-teal-400 rounded-full flex items-center justify-center text-white text-xs font-bold">
                    {userEmail[0].toUpperCase()}
                  </div>
                  <span className="text-sm font-medium text-indigo-700 max-w-[150px] truncate hidden sm:block">
                    {userEmail}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-50 border border-indigo-100 rounded-full text-indigo-700 text-sm font-semibold mb-6">
            <span className="w-2 h-2 bg-teal-500 rounded-full animate-pulse"></span>
            {hasAlreadyVoted ? 'Election Results' : '3-Factor Authentication Required'}
          </div>
          
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 mb-4">
            {hasAlreadyVoted ? (
              <>
                Your{' '}
                <span className="bg-gradient-to-r from-indigo-600 via-purple-600 to-teal-500 bg-clip-text text-transparent">
                  Department Results
                </span>
              </>
            ) : (
              <>
                Cast Your{' '}
                <span className="bg-gradient-to-r from-indigo-600 via-purple-600 to-teal-500 bg-clip-text text-transparent">
                  Vote Securely
                </span>
              </>
            )}
          </h1>
          <p className="text-xl text-slate-600 max-w-2xl mx-auto">
            {hasAlreadyVoted 
              ? 'View the election results for your department' 
              : 'Complete biometric verification to ensure the integrity of your vote'}
          </p>
        </div>

        {/* Progress Steps - Only show if not already voted */}
        {!hasAlreadyVoted && (
          <div className="flex justify-center mb-12">
            <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6 sm:p-8">
              <div className="flex items-center gap-4 sm:gap-8">
                {[1, 2, 3].map((num, idx) => (
                  <React.Fragment key={num}>
                    <div className="flex flex-col items-center gap-3">
                      <div
                        className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center transition-all duration-500 ${
                          step >= num
                            ? 'bg-gradient-to-br from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-500/30 scale-110'
                            : 'bg-slate-100 text-slate-400'
                        }`}
                      >
                        <svg className="w-8 h-8 sm:w-10 sm:h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={getStepIcon(num)} />
                        </svg>
                      </div>
                      <span className={`text-xs sm:text-sm font-semibold ${
                        step >= num ? 'text-indigo-700' : 'text-slate-400'
                      }`}>
                        {num === 1 ? 'Face' : num === 2 ? 'Hand' : 'Vote'}
                      </span>
                    </div>
                    {idx < 2 && (
                      <div className="flex flex-col items-center gap-1">
                        <div
                          className={`h-1 w-12 sm:w-20 rounded-full transition-all duration-500 ${
                            step > num ? 'bg-gradient-to-r from-indigo-500 to-purple-500' : 'bg-slate-200'
                          }`} 
                        />
                      </div>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* === AUTHENTICATION TIME DISPLAY === */}
        {authDuration > 0 && !hasAlreadyVoted && (
          <div className="text-center mb-6">
            <div className="inline-flex items-center gap-2 px-6 py-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-700 font-semibold text-lg">
              <span>✅ 3FA Re-verification completed in</span>
              <span className="font-bold bg-white px-4 py-1 rounded-xl shadow-sm">{authDuration} seconds</span>
            </div>
          </div>
        )}

        {/* Approval Error */}
        {approvalError && (
          <div className="max-w-3xl mx-auto mb-8 bg-gradient-to-r from-rose-50 to-red-50 border-l-4 border-rose-500 rounded-2xl p-6 shadow-lg animate-fade-in">
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 w-12 h-12 bg-rose-100 rounded-full flex items-center justify-center">
                <svg className="w-6 h-6 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-rose-900 mb-2">Access Denied</h3>
                <p className="text-rose-800 mb-4">{approvalError}</p>
                <button
                  onClick={() => navigate("/student-request", { state: { email: userEmail } })}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-rose-500 to-red-600 text-white font-semibold rounded-xl hover:from-rose-600 hover:to-red-700 transform hover:scale-105 transition-all duration-200 shadow-lg shadow-rose-500/30"
                >
                  Submit Student Request
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Error Alert */}
        {error && !approvalError && (
          <div className="max-w-3xl mx-auto mb-8 bg-rose-50 border border-rose-200 rounded-2xl p-6 shadow-md animate-fade-in">
            <div className="flex items-center gap-3">
              <svg className="w-6 h-6 text-rose-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-rose-700 font-medium">{error}</p>
            </div>
          </div>
        )}

        {/* Success Message */}
        {successMessage && !showResults && (
          <div className="max-w-3xl mx-auto mb-8 bg-emerald-50 border border-emerald-200 rounded-2xl p-6 shadow-lg animate-fade-in">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center flex-shrink-0">
                <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div>
                <h3 className="text-lg font-bold text-emerald-900 mb-1">Vote Recorded!</h3>
                <p className="text-emerald-700">{successMessage}</p>
              </div>
            </div>
          </div>
        )}

        {/* Main Content Card */}
        <div className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
          {/* Step Header - Only show if not already voted */}
          {!hasAlreadyVoted && (
            <div className="bg-gradient-to-r from-indigo-600 to-purple-600 p-6 sm:p-8 text-center relative overflow-hidden">
              <div className="absolute inset-0 opacity-10">
                <div className="absolute top-0 left-0 w-full h-full" style={{
                  backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)',
                  backgroundSize: '20px 20px'
                }}></div>
              </div>
              <div className="relative z-10">
                <h2 className="text-2xl sm:text-3xl font-bold text-white mb-2">
                  Step {step}: {step === 1 ? 'Face Re-Verification' : step === 2 ? 'Hand Re-Verification' : 'Cast Your Vote'}
                </h2>
                <p className="text-indigo-100">
                  {step === 1 ? 'Verify your identity with facial recognition' : 
                   step === 2 ? 'Confirm with palm geometry verification' : 
                   'Select your preferred candidate'}
                </p>
              </div>
            </div>
          )}

          <div className="p-6 sm:p-8">
            {/* STEP 1: Face Verification */}
            {!hasAlreadyVoted && step === 1 && (
              <div className="animate-fade-in">
                <FaceCapture
                  mode="verify"
                  onVerified={handleFaceSuccess}
                  userEmail={userEmail}
                />
              </div>
            )}

            {/* STEP 2: Hand Verification */}
            {!hasAlreadyVoted && step === 2 && (
              <div className="animate-fade-in">
                <FingerprintCapture
                  mode="verify"
                  onVerified={handleHandSuccess}
                  userEmail={userEmail}
                />
              </div>
            )}

            {/* STEP 3: Cast Vote */}
            {!hasAlreadyVoted && step === 3 && !showResults && (
              <div className="animate-fade-in space-y-8">
                {/* Biometric Status */}
                <div className="flex flex-wrap justify-center gap-4">
                  <div className={`flex items-center gap-3 px-6 py-3 rounded-full border-2 font-semibold ${
                    faceVerified 
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-700' 
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      faceVerified ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}>
                      <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    Face Verified
                  </div>
                  
                  <div className={`flex items-center gap-3 px-6 py-3 rounded-full border-2 font-semibold ${
                    handVerified 
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-700' 
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      handVerified ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}>
                      <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    Hand Verified
                  </div>
                </div>

                {/* Contestants Grid */}
                {contestants.length === 0 ? (
                  <div className="text-center py-16 bg-slate-50 rounded-2xl border border-slate-200">
                    <div className="w-16 h-16 bg-slate-200 rounded-full flex items-center justify-center mx-auto mb-4">
                      <svg className="w-8 h-8 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                      </svg>
                    </div>
                    <p className="text-xl text-slate-600 font-medium mb-4">
                      No candidates available in your department.
                    </p>
                    <button 
                      onClick={fetchContestants}
                      className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 transition-colors"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      Retry Loading
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {contestants.map((c) => (
                      <div
                        key={c._id}
                        onClick={() => setSelectedCandidate(c._id)}
                        className={`group relative bg-white rounded-2xl p-6 border-2 transition-all duration-300 cursor-pointer hover:shadow-xl ${
                          selectedCandidate === c._id
                            ? 'border-emerald-500 shadow-lg shadow-emerald-500/20 ring-2 ring-emerald-500/20'
                            : 'border-slate-200 hover:border-indigo-300'
                        }`}
                      >
                        {/* Selection Badge */}
                        {selectedCandidate === c._id && (
                          <div className="absolute top-4 right-4 w-8 h-8 bg-emerald-500 rounded-full flex items-center justify-center shadow-lg animate-bounce">
                            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                            </svg>
                          </div>
                        )}

                        {/* Photo */}
                        <div className="relative mx-auto w-32 h-32 mb-4 rounded-full overflow-hidden border-4 border-white shadow-lg group-hover:scale-105 transition-transform duration-300">
                          {c.photoUrl ? (
                            <img
                              src={c.photoUrl}
                              alt={c.fullName}
                              className="w-full h-full object-cover"
                              onError={(e) => (e.target.src = 'https://via.placeholder.com/128?text=?')}
                            />
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-indigo-100 to-purple-100 flex items-center justify-center">
                              <span className="text-3xl font-bold text-indigo-600">
                                {c.fullName?.[0]?.toUpperCase() || '?'}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Info */}
                        <h3 className="text-xl font-bold text-slate-900 text-center mb-2 group-hover:text-indigo-700 transition-colors">
                          {c.fullName}
                        </h3>
                        <div className="flex items-center justify-center gap-2 mb-2">
                          <span className="px-3 py-1 bg-indigo-100 text-indigo-700 text-sm font-semibold rounded-full">
                            {c.position}
                          </span>
                        </div>
                        <p className="text-slate-500 text-center text-sm">
                          {c.department?.name || 'Department'}
                        </p>

                        {/* Hover Effect */}
                        <div className={`absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-b-2xl transition-opacity duration-300 ${selectedCandidate === c._id ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}></div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Vote Button Section */}
                <div className="text-center pt-8 border-t border-slate-200">
                  <button
                    onClick={handleVote}
                    disabled={voting || !selectedCandidate || contestants.length === 0 || !faceVerified || !handVerified}
                    className={`group inline-flex items-center gap-4 px-12 py-6 text-xl font-bold rounded-2xl shadow-2xl transition-all duration-300 transform hover:scale-[1.02] ${
                      voting || !selectedCandidate || contestants.length === 0 || !faceVerified || !handVerified
                        ? "bg-slate-300 cursor-not-allowed text-slate-500"
                        : "bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-emerald-500/30"
                    }`}
                  >
                    {voting ? (
                      <>
                        <div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin"></div>
                        Casting Vote...
                      </>
                    ) : (
                      <>
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        Cast Your Vote
                        <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                        </svg>
                      </>
                    )}
                  </button>

                  {/* Status Messages */}
                  <div className="mt-6 space-y-2">
                    {!faceVerified && (
                      <p className="text-rose-600 font-medium flex items-center justify-center gap-2">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        Face verification incomplete
                      </p>
                    )}
                    {!handVerified && (
                      <p className="text-rose-600 font-medium flex items-center justify-center gap-2">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        Hand verification incomplete
                      </p>
                    )}
                    {!selectedCandidate && faceVerified && handVerified && (
                      <p className="text-indigo-600 font-medium flex items-center justify-center gap-2">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
                        </svg>
                        Select a candidate above to vote
                      </p>
                    )}
                    {faceVerified && handVerified && selectedCandidate && (
                      <p className="text-emerald-600 font-medium flex items-center justify-center gap-2">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        Ready to vote! Click the button above.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* === DEPARTMENT RESULTS: Show after voting OR if already voted === */}
            {(showResults || hasAlreadyVoted) && departmentResults && (
              <div className="animate-fade-in">
                {/* Results Header */}
                <div className="text-center mb-8">
                  <h2 className="text-3xl font-bold text-emerald-700 mb-2">
                    🎉 Election Results
                  </h2>
                  <p className="text-slate-600">
                    {departmentResults.departmentName || 'Your Department'}
                  </p>
                </div>

                {/* Charts Component */}
                <ResultsCharts
                  totalStudents={departmentResults.totalStudents || 0}
                  votedStudents={departmentResults.totalVotes || 0}
                  turnoutPercentage={departmentResults.totalStudents 
                    ? Math.round((departmentResults.totalVotes / departmentResults.totalStudents) * 100) 
                    : 0}
                  contestants={departmentResults.contestants || []}
                  departmentName={departmentResults.departmentName || 'Your Department'}
                />

                {/* Back to Dashboard Button */}
                <div className="text-center mt-8">
                  <button
                    onClick={() => navigate('/dashboard')}
                    className="inline-flex items-center gap-2 px-8 py-4 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold rounded-xl hover:from-indigo-700 hover:to-purple-700 transition-all shadow-lg"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                    </svg>
                    Back to Dashboard
                  </button>
                </div>
              </div>
            )}

            {/* No Results Available Message */}
            {(showResults || hasAlreadyVoted) && !departmentResults && (
              <div className="text-center py-16">
                <div className="w-16 h-16 bg-slate-200 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-slate-700 mb-2">Results Not Available Yet</h3>
                <p className="text-slate-600">
                  The election results for your department will be displayed here once the election is completed.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes fade-in {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in {
          animation: fade-in 0.5s ease-out forwards;
        }
      `}</style>
    </div>
  );
}