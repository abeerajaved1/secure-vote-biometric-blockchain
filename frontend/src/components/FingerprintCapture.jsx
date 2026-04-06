// src/components/FingerprintCapture.jsx
import React, { useRef, useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Hands, HAND_CONNECTIONS } from '@mediapipe/hands';
import { drawConnectors, drawLandmarks } from '@mediapipe/drawing_utils';
import { Camera } from '@mediapipe/camera_utils';
import axios from 'axios';

// Create axios instance with credentials
const api = axios.create({
  baseURL: 'http://localhost:5000/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});

export default function FingerprintCapture({ mode = "register", onVerified, userEmail }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState(userEmail || '');
  const [status, setStatus] = useState('Initializing...');
  const [handDescriptor, setHandDescriptor] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [livenessDetected, setLivenessDetected] = useState(false);
  const [useUploadMode, setUseUploadMode] = useState(false);
  const [previewSrc, setPreviewSrc] = useState(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [apiError, setApiError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);

  const handsRef = useRef(null);
  const cameraRef = useRef(null);
  const previousLandmarksRef = useRef(null);
  const isProcessingRef = useRef(false);

  // Get email from props first, then URL query string, then fetch from API
  useEffect(() => {
    const getEmail = async () => {
      if (userEmail) {
        setEmail(userEmail);
        setStatus('Email loaded from props. Click "Start Camera" to begin.');
        return;
      }

      const params = new URLSearchParams(location.search);
      const urlEmail = params.get('email');
      if (urlEmail) {
        setEmail(decodeURIComponent(urlEmail));
        setStatus('Email loaded from URL. Click "Start Camera" to begin.');
        return;
      }

      try {
        const res = await api.get('/auth/me');
        if (res.data.user?.email) {
          setEmail(res.data.user.email);
          setStatus('Email loaded. Click "Start Camera" to begin.');
        } else {
          setStatus('Error: Not authenticated. Please login.');
          setTimeout(() => navigate('/login'), 2000);
        }
      } catch (err) {
        console.error('Failed to get user:', err);
        setStatus('Error: Session expired. Please login again.');
        setTimeout(() => navigate('/login'), 2000);
      }
    };

    getEmail();
  }, [userEmail, location.search, navigate]);

  // Initialize MediaPipe Hands
  useEffect(() => {
    const initializeHands = async () => {
      try {
        handsRef.current = new Hands({
          locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4/${file}`,
        });

        handsRef.current.setOptions({
          maxNumHands: 1,
          modelComplexity: 1,
          minDetectionConfidence: 0.65,
          minTrackingConfidence: 0.65,
        });

        handsRef.current.onResults(onResults);
        setIsInitialized(true);
        console.log('MediaPipe Hands initialized');
      } catch (err) {
        console.error('MediaPipe init error:', err);
        setStatus('Failed to initialize hand detection.');
      }
    };

    initializeHands();

    return () => {
      cleanup();
    };
  }, []);

  const cleanup = () => {
    if (cameraRef.current) {
      cameraRef.current.stop();
      cameraRef.current = null;
    }
    if (handsRef.current) {
      handsRef.current.close();
      handsRef.current = null;
    }
  };

  const startCamera = async () => {
    if (!email) {
      setStatus('Error: No email available. Please login.');
      return;
    }

    try {
      setStatus('Starting camera...');
      
      cameraRef.current = new Camera(videoRef.current, {
        onFrame: async () => {
          if (!videoRef.current || !videoRef.current.videoWidth) {
            return;
          }
          if (!isProcessingRef.current && handsRef.current) {
            isProcessingRef.current = true;
            try {
              await handsRef.current.send({ image: videoRef.current });
            } catch (e) {
              console.error('Frame processing error:', e);
            }
            isProcessingRef.current = false;
          }
        },
        width: 640,
        height: 480,
      });

      await cameraRef.current.start();
      setCameraActive(true);
      setStatus(
        mode === "register"
          ? 'Camera started. Show your open palm clearly.'
          : 'Camera started. Show your registered palm for verification.'
      );
    } catch (err) {
      console.error('Camera error:', err);
      setStatus('Camera access failed. Please use file upload option.');
      setUseUploadMode(true);
    }
  };

  const onResults = (results) => {
    if (!canvasRef.current) return;

    const ctx = canvasRef.current.getContext('2d');
    ctx.save();
    ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);

    if (videoRef.current && videoRef.current.readyState >= 2) {
      ctx.drawImage(videoRef.current, 0, 0, canvasRef.current.width, canvasRef.current.height);
    }

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
      const landmarks = results.multiHandLandmarks[0];

      drawConnectors(ctx, landmarks, HAND_CONNECTIONS, {
        color: '#00ff88',
        lineWidth: 5,
      });
      drawLandmarks(ctx, landmarks, {
        color: '#ff4444',
        lineWidth: 2,
        radius: 3,
      });

      const descriptor = computeHandDescriptor(landmarks);
      setHandDescriptor(descriptor);

      if (previousLandmarksRef.current) {
        const movement = calculateLandmarkMovement(previousLandmarksRef.current, landmarks);
        if (movement > 0.005) {
          setLivenessDetected(true);
        }
      }
      previousLandmarksRef.current = landmarks;

      setStatus(
        livenessDetected
          ? mode === "register"
            ? 'Hand detected with movement ✓ Ready to register!'
            : 'Hand verified with movement ✓ Ready!'
          : 'Hand detected. Please move slightly...'
      );
    } else {
      setStatus('No hand detected. Show your open palm clearly.');
      setLivenessDetected(false);
      previousLandmarksRef.current = null;
    }

    ctx.restore();
  };

  const computeHandDescriptor = (landmarks) => {
    const distances = [];
    const wrist = landmarks[0];

    for (let i = 1; i < landmarks.length; i++) {
      const p = landmarks[i];
      const dx = p.x - wrist.x;
      const dy = p.y - wrist.y;
      const dz = (p.z || 0) - (wrist.z || 0);
      distances.push(Math.hypot(dx, dy, dz));
    }

    return distances;
  };

  const calculateLandmarkMovement = (prev, curr) => {
    let total = 0;
    for (let i = 0; i < prev.length; i++) {
      total += Math.hypot(
        prev[i].x - curr[i].x,
        prev[i].y - curr[i].y,
        (prev[i].z || 0) - (curr[i].z || 0)
      );
    }
    return total / prev.length;
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (cameraRef.current) {
      cameraRef.current.stop();
      cameraRef.current = null;
      setCameraActive(false);
    }

    const url = URL.createObjectURL(file);
    setPreviewSrc(url);
    setUseUploadMode(true);
    setStatus('Processing uploaded image...');

    try {
      const img = new Image();
      img.src = url;
      
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });

      if (handsRef.current) {
        const results = await handsRef.current.send({ image: img });

        if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
          const landmarks = results.multiHandLandmarks[0];
          const descriptor = computeHandDescriptor(landmarks);
          setHandDescriptor(descriptor);
          setLivenessDetected(true);
          setStatus('Hand detected in uploaded image ✓ Ready!');
          
          if (canvasRef.current) {
            const ctx = canvasRef.current.getContext('2d');
            ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
            ctx.drawImage(img, 0, 0, canvasRef.current.width, canvasRef.current.height);
            
            drawConnectors(ctx, landmarks, HAND_CONNECTIONS, {
              color: '#00ff88',
              lineWidth: 5,
            });
            drawLandmarks(ctx, landmarks, {
              color: '#ff4444',
              lineWidth: 2,
              radius: 3,
            });
          }
        } else {
          setStatus('No hand detected in image. Please try another photo.');
          setHandDescriptor(null);
          setLivenessDetected(false);
        }
      }
    } catch (err) {
      console.error('File processing error:', err);
      setStatus('Error processing image: ' + err.message);
    }
  };

  const handleRegister = async () => {
    if (!handDescriptor || !livenessDetected) {
      alert('Cannot register: hand not detected or no liveness confirmed.');
      return;
    }

    if (!email) {
      alert('Email is missing. Please login again.');
      return;
    }

    setIsSubmitting(true);
    setApiError(null);
    setStatus('Registering hand biometric...');

    try {
      console.log('Sending registration request:', {
        email,
        handDescriptorLength: handDescriptor.length
      });

      const response = await api.post('/biometric/register-hand', {
        email: email,
        handDescriptor: handDescriptor
      });

      if (response.data.success) {
        setStatus('Hand registered successfully! ✓ Redirecting...');
        setTimeout(() => navigate('/dashboard'), 1800);
      } else {
        setStatus('Registration failed: ' + (response.data.message || 'Unknown error'));
      }
    } catch (err) {
      console.error('Registration error:', err.response?.data, err.message);
      const errorMsg = err.response?.data?.message || err.message || 'Network/server error';
      
      if (err.response?.status === 403) {
        setApiError(errorMsg);
      } else {
        setStatus('Error: ' + errorMsg);
      }

      if (err.response?.status === 401) {
        alert('Session expired. Please login again.');
        navigate('/login');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // KEY FIX: Use different endpoints for register vs verify
  const handleVerify = async () => {
    if (!handDescriptor || !livenessDetected) {
      alert('Cannot verify: hand not detected.');
      return;
    }

    if (!email) {
      alert('Email is missing.');
      return;
    }

    setIsProcessing(true);
    setApiError(null);
    setStatus('Verifying hand...');

    try {
      // CRITICAL FIX: Choose endpoint based on mode
      // mode === "verify" → voting re-verification (NO blockchain)
      // mode === "login" → initial login (WITH blockchain)
      
      let endpoint;
      let payload;
      
      if (mode === "verify") {
        // For voting re-verification: use NEW local-only endpoint
        endpoint = 'http://localhost:5000/api/auth/biometric/verify-hand-for-vote';
        payload = {
          email: email,
          handDescriptor: handDescriptor
        };
        console.log('[Verify] Using local-only endpoint (no blockchain):', endpoint);
      } else {
        // For login: use existing endpoint with blockchain
        endpoint = 'http://localhost:5000/api/auth/biometric/login-hand';
        // Sort descriptor for consistency with blockchain storage
        const sortedDescriptor = [...handDescriptor].sort((a, b) => a - b);
        payload = {
          email: email,
          handDescriptor: sortedDescriptor
        };
        console.log('[Login] Using blockchain endpoint:', endpoint);
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || `Server error: ${response.status}`);
      }

      if (data.success) {
        setStatus('Verified! ✓');
        if (onVerified) {
          onVerified(handDescriptor); // Pass descriptor to parent (VotePageWith3FA)
        }
      } else {
        setStatus('Verification failed: ' + (data.message || 'Unknown error'));
      }

    } catch (err) {
      console.error('Verification error:', err);
      let msg = err.message || 'Verification failed';
      
      if (err.message.includes('401') || err.response?.status === 401) {
        msg = 'Hand did not match stored data. Please try again.';
      } else if (err.message.includes('403')) {
        msg = 'Account not approved or not registered.';
        setApiError(msg);
      }
      
      setStatus('Error: ' + msg);
    } finally {
      setIsProcessing(false);
    }
  };

  const getStatusColor = () => {
    if (status.includes('✓') || status.includes('success')) return 'text-emerald-600 bg-emerald-50 border-emerald-200';
    if (status.includes('Error') || status.includes('failed')) return 'text-rose-600 bg-rose-50 border-rose-200';
    return 'text-indigo-600 bg-indigo-50 border-indigo-200';
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800">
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
            <div className="text-sm text-slate-500 font-medium">
              {mode === "register" ? "Hand Registration" : "Hand Verification"}
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl mb-4 shadow-lg shadow-indigo-500/30">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 11.5V14m0-2.5v-6a1.5 1.5 0 113 0m-3 6a1.5 1.5 0 00-3 0v2a7.5 7.5 0 0015 0v-5a1.5 1.5 0 00-3 0m-6-3V11m0-5.5v-1a1.5 1.5 0 013 0v1m0 0V11m0-5.5a1.5 1.5 0 013 0v3m0 0V11" />
            </svg>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-2">
            {mode === "register" ? "Register Hand Biometric" : "Verify Hand Identity"}
          </h1>
          <p className="text-slate-600 text-lg max-w-2xl mx-auto">
            {mode === "register"
              ? "Secure your account with palm geometry recognition"
              : "Confirm your identity with your registered hand pattern"}
          </p>
          {email && (
            <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-indigo-50 rounded-full text-indigo-700 text-sm font-medium">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
              </svg>
              {email}
            </div>
          )}
        </div>

        {/* API Error Alert */}
        {apiError && (
          <div className="max-w-2xl mx-auto mb-8 bg-gradient-to-r from-rose-50 to-red-50 border-l-4 border-rose-500 rounded-2xl p-6 shadow-lg animate-fade-in">
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 w-12 h-12 bg-rose-100 rounded-full flex items-center justify-center">
                <svg className="w-6 h-6 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-rose-900 mb-2">Account Verification Required</h3>
                <p className="text-rose-800 mb-4">{apiError}</p>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => navigate("/student-request", { state: { email } })}
                    className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-rose-500 to-red-600 text-white font-semibold rounded-xl hover:from-rose-600 hover:to-red-700 transform hover:scale-105 transition-all duration-200 shadow-lg shadow-rose-500/30"
                  >
                    Submit Student Request
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                    </svg>
                  </button>
                  <button
                    onClick={() => setApiError(null)}
                    className="inline-flex items-center gap-2 px-6 py-3 bg-white text-rose-600 font-semibold rounded-xl border-2 border-rose-200 hover:bg-rose-50 transition-all duration-200"
                  >
                    Try Again
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Main Camera Section */}
          <div className="lg:col-span-2 space-y-6">
            {/* Video Container */}
            <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-6">
              <div className="relative rounded-xl overflow-hidden bg-slate-900 shadow-inner" style={{ aspectRatio: '4/3' }}>
                {/* Corner Brackets */}
                <div className="absolute top-4 left-4 w-8 h-8 border-l-4 border-t-4 border-teal-500 rounded-tl-lg z-20"></div>
                <div className="absolute top-4 right-4 w-8 h-8 border-r-4 border-t-4 border-teal-500 rounded-tr-lg z-20"></div>
                <div className="absolute bottom-4 left-4 w-8 h-8 border-l-4 border-b-4 border-teal-500 rounded-bl-lg z-20"></div>
                <div className="absolute bottom-4 right-4 w-8 h-8 border-r-4 border-b-4 border-teal-500 rounded-br-lg z-20"></div>

                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                  style={{ display: useUploadMode && previewSrc ? 'none' : 'block' }}
                />
                <canvas
                  ref={canvasRef}
                  width={640}
                  height={480}
                  className="absolute inset-0 w-full h-full pointer-events-none z-10"
                />
                
                {useUploadMode && previewSrc && (
                  <img 
                    src={previewSrc} 
                    alt="Upload preview"
                    className="absolute inset-0 w-full h-full object-contain bg-slate-900"
                  />
                )}

                {/* Placeholder when no camera */}
                {!cameraActive && !useUploadMode && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-800 z-30">
                    <div className="w-20 h-20 bg-slate-700 rounded-full flex items-center justify-center mb-4">
                      <svg className="w-10 h-10 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <p className="text-slate-400 font-medium">Camera not started</p>
                    <p className="text-slate-500 text-sm mt-1">Click "Start Camera" below</p>
                  </div>
                )}

                {/* Hand Guide Overlay */}
                {cameraActive && !useUploadMode && !handDescriptor && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                    <div className="w-40 h-48 border-2 border-dashed border-white/30 rounded-2xl flex items-center justify-center">
                      <div className="text-white/50 text-sm font-medium">Show palm here</div>
                    </div>
                  </div>
                )}

                {/* Success Overlay */}
                {handDescriptor && livenessDetected && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-emerald-900/80 backdrop-blur-sm z-30 animate-fade-in">
                    <div className="w-20 h-20 bg-emerald-500 rounded-full flex items-center justify-center mb-4 animate-bounce">
                      <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <h3 className="text-xl font-bold text-white">Hand Detected!</h3>
                    <p className="text-emerald-100 mt-1">Ready to {mode === "register" ? "register" : "verify"}</p>
                  </div>
                )}
              </div>

              {/* Status Bar */}
              <div className="mt-6">
                <div className={`rounded-xl p-4 border-2 transition-all duration-300 ${getStatusColor()}`}>
                  <div className="flex items-center gap-3">
                    {status.includes('✓') || status.includes('success') ? (
                      <svg className="w-6 h-6 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    ) : status.includes('Error') ? (
                      <svg className="w-6 h-6 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    ) : (
                      <div className="w-6 h-6 border-2 border-current border-t-transparent rounded-full animate-spin flex-shrink-0"></div>
                    )}
                    <p className="font-semibold text-lg">{status}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Control Buttons */}
            <div className="flex flex-wrap gap-3 justify-center">
              {!useUploadMode && !cameraActive && (
                <button
                  onClick={startCamera}
                  disabled={!email || !isInitialized}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-semibold rounded-xl hover:from-indigo-700 hover:to-purple-700 transform hover:scale-105 transition-all duration-200 shadow-lg shadow-indigo-500/30 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                  {isInitialized ? 'Start Camera' : 'Initializing...'}
                </button>
              )}

              {!useUploadMode && cameraActive && (
                <button
                  onClick={() => {
                    if (cameraRef.current) {
                      cameraRef.current.stop();
                      cameraRef.current = null;
                    }
                    setCameraActive(false);
                    setUseUploadMode(true);
                    setStatus('Switched to upload mode. Select an image.');
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  Switch to Upload
                </button>
              )}

              {useUploadMode && (
                <button
                  onClick={() => {
                    setUseUploadMode(false);
                    setPreviewSrc(null);
                    setHandDescriptor(null);
                    setLivenessDetected(false);
                    setStatus('Click "Start Camera" to use camera');
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                  Use Camera
                </button>
              )}

              <label className="cursor-pointer">
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <span className="inline-flex items-center gap-2 px-6 py-3 bg-teal-100 text-teal-700 font-semibold rounded-xl hover:bg-teal-200 transition-colors">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                  </svg>
                  Upload Image
                </span>
              </label>
            </div>

            {/* Action Button */}
            {handDescriptor && livenessDetected && !apiError && (
              <div className="flex justify-center animate-fade-in-up">
                <button
                  onClick={mode === "register" ? handleRegister : handleVerify}
                  disabled={isProcessing || isSubmitting}
                  className={`inline-flex items-center gap-3 px-10 py-5 text-xl font-bold rounded-xl shadow-xl transform hover:scale-105 transition-all duration-300 ${
                    isProcessing || isSubmitting
                      ? 'bg-slate-400 cursor-not-allowed'
                      : mode === "register"
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-emerald-500/30'
                      : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white shadow-indigo-500/30'
                  }`}
                >
                  {isProcessing || isSubmitting ? (
                    <>
                      <div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin"></div>
                      Processing...
                    </>
                  ) : (
                    <>
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      {mode === "register" ? 'Register Hand' : 'Verify Identity'}
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                      </svg>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Sidebar Info */}
          <div className="space-y-6">
            {/* Liveness Status */}
            <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6">
              <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                <svg className="w-5 h-5 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Detection Status
              </h3>
              
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                  <span className="text-slate-600 font-medium">Hand Detected</span>
                  <span className={`flex items-center gap-2 ${handDescriptor ? 'text-emerald-600' : 'text-slate-400'}`}>
                    {handDescriptor ? (
                      <>
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                        </svg>
                        Yes
                      </>
                    ) : (
                      'Waiting...'
                    )}
                  </span>
                </div>

                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                  <span className="text-slate-600 font-medium">Liveness Check</span>
                  <span className={`flex items-center gap-2 ${livenessDetected ? 'text-emerald-600' : 'text-slate-400'}`}>
                    {livenessDetected ? (
                      <>
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                        </svg>
                        Passed
                      </>
                    ) : (
                      'Pending...'
                    )}
                  </span>
                </div>

                {handDescriptor && (
                  <div className="p-4 bg-indigo-50 rounded-xl border border-indigo-100">
                    <p className="text-xs text-indigo-600 font-mono mb-1">Descriptor Points</p>
                    <p className="text-2xl font-bold text-indigo-900">{handDescriptor.length}</p>
                    <p className="text-xs text-indigo-500 mt-1">Landmark distances captured</p>
                  </div>
                )}
              </div>
            </div>

            {/* Instructions */}
            <div className="bg-gradient-to-br from-indigo-50 to-purple-50 rounded-2xl p-6 border border-indigo-100">
              <h3 className="font-bold text-indigo-900 mb-4 flex items-center gap-2">
                <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                How to Position Your Hand
              </h3>
              <ul className="space-y-3 text-sm text-indigo-800">
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 w-6 h-6 bg-indigo-200 rounded-full flex items-center justify-center text-xs font-bold text-indigo-700">1</span>
                  <span>Open your palm fully facing the camera</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 w-6 h-6 bg-indigo-200 rounded-full flex items-center justify-center text-xs font-bold text-indigo-700">2</span>
                  <span>Keep fingers slightly spread apart</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 w-6 h-6 bg-indigo-200 rounded-full flex items-center justify-center text-xs font-bold text-indigo-700">3</span>
                  <span>Move your hand slightly to confirm liveness</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 w-6 h-6 bg-indigo-200 rounded-full flex items-center justify-center text-xs font-bold text-indigo-700">4</span>
                  <span>Ensure good lighting conditions</span>
                </li>
              </ul>
            </div>

            {/* Security Info */}
            <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl shadow-lg p-6 text-white">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-white/10 rounded-lg flex items-center justify-center">
                  <svg className="w-6 h-6 text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </div>
                <h3 className="font-bold text-lg">Privacy Protected</h3>
              </div>
              <p className="text-slate-300 text-sm leading-relaxed mb-4">
                Your hand geometry data is converted to a mathematical descriptor and encrypted. 
                Original images are never stored.
              </p>
              <div className="flex items-center gap-2 text-xs text-teal-400 font-mono">
                <span className="w-2 h-2 bg-teal-400 rounded-full animate-pulse"></span>
                MediaPipe AI Processing
              </div>
            </div>

            {/* Skip Option */}
            {mode === "register" && (
              <button
                onClick={() => navigate('/dashboard')}
                className="w-full py-3 text-slate-500 hover:text-slate-700 font-medium text-sm transition-colors flex items-center justify-center gap-2"
              >
                Skip for now
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes fade-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .animate-fade-in {
          animation: fade-in 0.5s ease-out forwards;
        }
        @keyframes fade-in-up {
          from { 
            opacity: 0; 
            transform: translateY(20px); 
          }
          to { 
            opacity: 1; 
            transform: translateY(0); 
          }
        }
        .animate-fade-in-up {
          animation: fade-in-up 0.5s ease-out forwards;
        }
      `}</style>
    </div>
  );
}