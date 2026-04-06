// src/components/FaceCapture.jsx
import React, { useRef, useEffect, useState, useCallback } from "react";
import * as faceapi from "face-api.js";
import { useNavigate, useLocation } from "react-router-dom";

export default function FaceCapture({ mode = "register", onVerified }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();
  const prevEyeDistRef = useRef(null);

  const [status, setStatus] = useState("Initializing camera & models...");
  const [step, setStep] = useState("loading");
  const [email, setEmail] = useState("");
  const [faceDescriptor, setFaceDescriptor] = useState(null);
  const [blinkCount, setBlinkCount] = useState(0);
  const [headMoveCount, setHeadMoveCount] = useState(0);
  const [matchDistance, setMatchDistance] = useState(null);
  const [matchResult, setMatchResult] = useState(null);
  const [error, setError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState(null);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [videoReady, setVideoReady] = useState(false);

  // Get email
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const queryEmail = params.get("email");

    if (queryEmail) {
      const decoded = decodeURIComponent(queryEmail);
      setEmail(decoded);
    } else if (location.state?.email) {
      setEmail(location.state.email);
    } else {
      setError("No email provided. Please log in again.");
      setStatus("Error: Missing email");
    }
  }, [location]);

  // Load models
  useEffect(() => {
    if (!email) return;

    const loadModels = async () => {
      try {
        setStatus("Loading AI models...");
        const MODEL_URL = process.env.PUBLIC_URL + "/models";

        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);

        setModelsLoaded(true);
        setStatus(
          mode === "register"
            ? "Camera ready. Look straight and blink 2–3 times..."
            : "Camera ready. Position your face clearly..."
        );
      } catch (err) {
        console.error("Model load error:", err);
        setError("Failed to load face recognition models.");
        setStatus("Model loading failed");
      }
    };

    loadModels();
  }, [email, mode]);

  // Start camera
  useEffect(() => {
    if (!modelsLoaded || !email) return;

    let stream = null;

    const startVideo = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user" },
        });

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }

        videoRef.current.onloadeddata = () => {
          if (videoRef.current?.videoWidth > 0) {
            setVideoReady(true);
          }
        };
      } catch (err) {
        console.error("Camera error:", err);
        setError("Camera access denied. Please allow permission.");
        setStatus("Camera permission required");
      }
    };

    startVideo();

    return () => {
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [modelsLoaded, email]);

  // Detection loop
  const detectionInterval = useRef(null);

  const runDetection = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || !videoReady) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;

    const displaySize = { width: video.videoWidth, height: video.videoHeight };
    faceapi.matchDimensions(canvas, displaySize);

    try {
      const detection = await faceapi
        .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) {
        setStatus("No face detected — please face the camera directly.");
        return;
      }

      // Draw overlay
      const resized = faceapi.resizeResults(detection, displaySize);
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      faceapi.draw.drawDetections(canvas, resized);
      faceapi.draw.drawFaceLandmarks(canvas, resized);

      // Liveness: Blink
      const landmarks = detection.landmarks;
      const leftEye = landmarks.getLeftEye();
      const rightEye = landmarks.getRightEye();
      const leftOpen = Math.abs(leftEye[1].y - leftEye[5].y);
      const rightOpen = Math.abs(rightEye[1].y - rightEye[5].y);
      const avgEyeOpen = (leftOpen + rightOpen) / 2;

      if (avgEyeOpen < 10) {
        setBlinkCount((prev) => prev + 1);
        setStatus(`Blink detected (${blinkCount + 1}/3)`);
      }

      // Liveness: Head movement
      const eyeDist = Math.abs(leftEye[0].x - rightEye[3].x);
      if (prevEyeDistRef.current !== null) {
        if (Math.abs(eyeDist - prevEyeDistRef.current) > 18) {
          setHeadMoveCount((prev) => prev + 1);
          setStatus("Head movement detected ✓");
        }
      }
      prevEyeDistRef.current = eyeDist;

      // Enough evidence → act
      const hasEnoughLiveness = blinkCount >= 2 || headMoveCount >= 1;

      if (hasEnoughLiveness && step === "detecting") {
        const liveDescriptor = detection.descriptor;

        if (mode === "register") {
          // REGISTRATION MODE
          const descriptorArray = Array.from(liveDescriptor);
          setFaceDescriptor(descriptorArray);
          setStatus("Face captured successfully! ✓");
          setStep("success");
          clearInterval(detectionInterval.current);
          
          // CRITICAL FIX: Pass descriptor to parent immediately for registration mode
          if (onVerified) {
            console.log('[FaceCapture] Registration mode - calling onVerified with descriptor');
            onVerified(descriptorArray);
          }
          
        } else if (mode === "verify") {
          // VERIFICATION MODE
          setStatus("Liveness confirmed ✓ Comparing face...");

          const res = await fetch(
            `http://localhost:5000/api/biometric/face/${encodeURIComponent(email)}`,
            { credentials: "include" }
          );

          if (!res.ok) throw new Error("Cannot fetch stored face data");

          const data = await res.json();
          if (!data.success || !data.descriptor) {
            throw new Error("No registered face found for this account");
          }

          const stored = new Float32Array(data.descriptor);
          const dist = faceapi.euclideanDistance(liveDescriptor, stored);

          setMatchDistance(dist.toFixed(3));

          const THRESHOLD = 0.42;

          if (dist < THRESHOLD) {
            setMatchResult("match");
            setStatus(`Face verified! (distance ${dist.toFixed(3)})`);
            setStep("success");
            clearInterval(detectionInterval.current);
            
            // CRITICAL FIX: Pass the live descriptor to parent, not empty
            console.log('[FaceCapture] Verification success - calling onVerified with descriptor');
            if (onVerified) onVerified(Array.from(liveDescriptor)); // ← FIXED: Now passes descriptor!
            
          } else {
            setMatchResult("no-match");
            setStatus(`Face does not match (distance ${dist.toFixed(3)}). Try again.`);
            setBlinkCount(0);
            setHeadMoveCount(0);
            prevEyeDistRef.current = null;
          }
        }
      }
    } catch (err) {
      console.error(err);
      setError(err.message);
      setStatus("Error during verification");
    }
  }, [videoReady, mode, email, blinkCount, headMoveCount, onVerified, step]);

  useEffect(() => {
    if (!videoReady || step === "success" || step === "loading") return;

    setStep("detecting");
    detectionInterval.current = setInterval(runDetection, 500);
    prevEyeDistRef.current = null;

    const timeout = setTimeout(() => {
      if (step !== "success") {
        setStatus("Verification timeout. Please try again.");
        setError("Took too long — refresh or check lighting");
      }
    }, 45000);

    return () => {
      if (detectionInterval.current) clearInterval(detectionInterval.current);
      clearTimeout(timeout);
    };
  }, [videoReady, step, runDetection]);

  // Register face to backend
  const handleRegister = async () => {
    if (!faceDescriptor || !email) return;

    setIsSubmitting(true);
    setApiError(null);

    try {
      const res = await fetch("http://localhost:5000/api/biometric/register-face", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, faceDescriptor }),
      });

      const result = await res.json();

      if (res.ok && result.success) {
        setStatus("Face registered successfully! Redirecting...");
        setTimeout(() => {
          navigate(`/fingerprint-capture?email=${encodeURIComponent(email)}`);
        }, 1400);
      } else {
        setApiError(result.message || "Registration failed");
      }
    } catch (err) {
      setApiError("Server connection error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRetry = () => {
    setBlinkCount(0);
    setHeadMoveCount(0);
    setMatchResult(null);
    setMatchDistance(null);
    setError(null);
    setStatus("Retrying... Please face the camera and blink slowly.");
    setStep("detecting");
    prevEyeDistRef.current = null;
  };

  // Handle proceed button click in verify mode
  const handleProceed = () => {
    console.log('[FaceCapture] Proceed button clicked, faceDescriptor:', faceDescriptor ? 'present' : 'missing');
    // Use the stored faceDescriptor if available, otherwise the verification already called onVerified
    if (onVerified) {
      onVerified(faceDescriptor || null);
    }
  };

  // Helper function to get status color
  const getStatusColor = () => {
    if (status.includes("success") || status.includes("verified") || status.includes("✓")) return "text-emerald-600 bg-emerald-50 border-emerald-200";
    if (status.includes("No match") || status.includes("error") || error || status.includes("failed")) return "text-rose-600 bg-rose-50 border-rose-200";
    return "text-indigo-600 bg-indigo-50 border-indigo-200";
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
              {mode === "register" ? "Biometric Registration" : "Identity Verification"}
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header Card */}
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden mb-6">
          <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-teal-500 p-8 text-center relative overflow-hidden">
            {/* Background Pattern */}
            <div className="absolute inset-0 opacity-10">
              <div className="absolute top-0 left-0 w-full h-full" style={{
                backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)',
                backgroundSize: '20px 20px'
              }}></div>
            </div>
            
            <div className="relative z-10">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-white/20 backdrop-blur-sm rounded-2xl mb-4">
                {mode === "register" ? (
                  <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                ) : (
                  <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                )}
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold text-white mb-2">
                {mode === "register" ? "Register Your Face" : "Verify Your Identity"}
              </h1>
              <p className="text-indigo-100 text-lg max-w-2xl mx-auto">
                {mode === "register"
                  ? "Secure your account with facial recognition technology"
                  : "Confirm your identity to access the voting system"}
              </p>
              {email && (
                <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur-sm rounded-full text-white/90 text-sm font-medium">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
                  </svg>
                  {email}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Main Camera Section */}
          <div className="lg:col-span-2 space-y-6">
            {/* Video Container */}
            <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6">
              <div className="relative rounded-xl overflow-hidden bg-slate-900 shadow-inner">
                {/* Corner Accents */}
                <div className="absolute top-4 left-4 w-8 h-8 border-l-4 border-t-4 border-indigo-500 rounded-tl-lg z-20"></div>
                <div className="absolute top-4 right-4 w-8 h-8 border-r-4 border-t-4 border-indigo-500 rounded-tr-lg z-20"></div>
                <div className="absolute bottom-4 left-4 w-8 h-8 border-l-4 border-b-4 border-indigo-500 rounded-bl-lg z-20"></div>
                <div className="absolute bottom-4 right-4 w-8 h-8 border-r-4 border-b-4 border-indigo-500 rounded-br-lg z-20"></div>

                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  className="w-full h-auto object-cover"
                />
                <canvas
                  ref={canvasRef}
                  className="absolute inset-0 pointer-events-none z-10"
                  width={videoRef.current?.videoWidth || 640}
                  height={videoRef.current?.videoHeight || 480}
                />

                {!videoReady && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/90 z-30">
                    <div className="relative">
                      <div className="w-20 h-20 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
                      <div className="absolute inset-0 w-20 h-20 border-4 border-transparent border-t-teal-400 rounded-full animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }}></div>
                    </div>
                    <p className="mt-4 text-white font-medium animate-pulse">Initializing camera...</p>
                  </div>
                )}

                {/* Face Guide Overlay */}
                {videoReady && step !== "success" && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                    <div className="w-48 h-64 border-2 border-dashed border-white/30 rounded-full flex items-center justify-center">
                      <div className="w-40 h-56 border border-white/20 rounded-full"></div>
                    </div>
                  </div>
                )}

                {/* Success Overlay */}
                {step === "success" && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-emerald-900/80 backdrop-blur-sm z-30 animate-fade-in">
                    <div className="w-24 h-24 bg-emerald-500 rounded-full flex items-center justify-center mb-4 animate-bounce">
                      <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <h3 className="text-2xl font-bold text-white mb-2">Success!</h3>
                    <p className="text-emerald-100">Face {mode === "register" ? "captured" : "verified"} successfully</p>
                  </div>
                )}
              </div>

              {/* Status Bar */}
              <div className="mt-6">
                <div className={`rounded-xl p-4 border-2 transition-all duration-300 ${getStatusColor()}`}>
                  <div className="flex items-center gap-3">
                    {status.includes("success") || status.includes("verified") ? (
                      <svg className="w-6 h-6 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    ) : status.includes("No match") || error ? (
                      <svg className="w-6 h-6 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    ) : (
                      <div className="w-6 h-6 border-2 border-current border-t-transparent rounded-full animate-spin flex-shrink-0"></div>
                    )}
                    <div className="flex-1">
                      <p className="font-semibold text-lg">{status}</p>
                      {matchDistance && (
                        <p className="text-sm opacity-80 mt-1">
                          Similarity score: {(1 - parseFloat(matchDistance)).toFixed(2)}% (distance: {matchDistance})
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {error && (
                  <div className="mt-4 bg-rose-50 border-l-4 border-rose-500 rounded-r-xl p-4 flex items-start gap-3">
                    <svg className="w-5 h-5 text-rose-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    <p className="text-rose-700 font-medium">{error}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-4">
              {step === "success" ? (
                mode === "register" ? (
                  <button
                    onClick={handleRegister}
                    disabled={isSubmitting}
                    className="flex-1 inline-flex items-center justify-center gap-3 px-8 py-4 bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold rounded-xl shadow-lg shadow-emerald-500/30 hover:from-emerald-600 hover:to-teal-700 transform hover:scale-[1.02] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                        Saving Biometric Data...
                      </>
                    ) : (
                      <>
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                        </svg>
                        Save & Continue to Fingerprint
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                        </svg>
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    onClick={handleProceed}
                    className="flex-1 inline-flex items-center justify-center gap-3 px-8 py-4 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold rounded-xl shadow-lg shadow-indigo-500/30 hover:from-indigo-700 hover:to-purple-700 transform hover:scale-[1.02] transition-all duration-200"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Proceed to Hand Verification
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                    </svg>
                  </button>
                )
              ) : (
                <>
                  <button
                    onClick={handleRetry}
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-6 py-4 bg-amber-100 text-amber-700 font-semibold rounded-xl hover:bg-amber-200 transition-colors"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    Retry Capture
                  </button>
                  
                  <button
                    onClick={() => navigate("/dashboard")}
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-6 py-4 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-colors"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    Cancel
                  </button>
                </>
              )}
            </div>

            {apiError && (
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-center gap-3 animate-shake">
                <svg className="w-6 h-6 text-rose-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p className="text-rose-700 font-medium">{apiError}</p>
              </div>
            )}
          </div>

          {/* Sidebar Info */}
          <div className="space-y-6">
            {/* Liveness Progress */}
            <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6">
              <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Liveness Check
              </h3>
              
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm font-medium mb-2">
                    <span className="text-slate-600">Blinks Detected</span>
                    <span className={`${blinkCount >= 2 ? 'text-emerald-600' : 'text-indigo-600'}`}>
                      {blinkCount}/3
                    </span>
                  </div>
                  <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                    <div 
                      className={`h-full transition-all duration-500 rounded-full ${blinkCount >= 2 ? 'bg-emerald-500' : 'bg-indigo-500'}`}
                      style={{ width: `${Math.min((blinkCount / 3) * 100, 100)}%` }}
                    ></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-sm font-medium mb-2">
                    <span className="text-slate-600">Head Movement</span>
                    <span className={`${headMoveCount >= 1 ? 'text-emerald-600' : 'text-indigo-600'}`}>
                      {headMoveCount}/1
                    </span>
                  </div>
                  <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                    <div 
                      className={`h-full transition-all duration-500 rounded-full ${headMoveCount >= 1 ? 'bg-emerald-500' : 'bg-indigo-500'}`}
                      style={{ width: `${headMoveCount >= 1 ? '100%' : '0%'}` }}
                    ></div>
                  </div>
                </div>
              </div>

              <div className="mt-6 p-4 bg-indigo-50 rounded-xl border border-indigo-100">
                <p className="text-sm text-indigo-800 font-medium mb-2">Instructions:</p>
                <ul className="text-sm text-indigo-700 space-y-2">
                  <li className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full mt-2 flex-shrink-0"></span>
                    Face the camera directly
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full mt-2 flex-shrink-0"></span>
                    Blink slowly 2-3 times
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full mt-2 flex-shrink-0"></span>
                    Slightly move your head
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full mt-2 flex-shrink-0"></span>
                    Ensure good lighting
                  </li>
                </ul>
              </div>
            </div>

            {/* Security Info */}
            <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl shadow-lg p-6 text-white">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-white/10 rounded-lg flex items-center justify-center">
                  <svg className="w-6 h-6 text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </div>
                <h3 className="font-bold text-lg">Secure Processing</h3>
              </div>
              <p className="text-slate-300 text-sm leading-relaxed mb-4">
                Your biometric data is encrypted and stored securely. We use liveness detection to prevent spoofing attempts.
              </p>
              <div className="flex items-center gap-2 text-xs text-teal-400 font-mono">
                <span className="w-2 h-2 bg-teal-400 rounded-full animate-pulse"></span>
                256-bit Encryption Active
              </div>
            </div>

            {matchResult && (
              <div className={`rounded-2xl shadow-lg p-6 border-2 ${matchResult === 'match' ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'}`}>
                <div className="flex items-center gap-3 mb-3">
                  {matchResult === 'match' ? (
                    <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center">
                      <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                  ) : (
                    <div className="w-12 h-12 bg-rose-100 rounded-full flex items-center justify-center">
                      <svg className="w-6 h-6 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                  )}
                  <div>
                    <h4 className={`font-bold ${matchResult === 'match' ? 'text-emerald-900' : 'text-rose-900'}`}>
                      {matchResult === 'match' ? 'Match Confirmed' : 'No Match Found'}
                    </h4>
                    <p className={`text-sm ${matchResult === 'match' ? 'text-emerald-700' : 'text-rose-700'}`}>
                      Distance: {matchDistance}
                    </p>
                  </div>
                </div>
                <div className="text-xs text-slate-600 mt-2">
                  {matchResult === 'match' 
                    ? 'Your face matches the registered biometric data.' 
                    : 'Face does not match stored records. Please try again.'}
                </div>
              </div>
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
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          10%, 30%, 50%, 70%, 90% { transform: translateX(-5px); }
          20%, 40%, 60%, 80% { transform: translateX(5px); }
        }
        .animate-shake {
          animation: shake 0.5s ease-in-out;
        }
      `}</style>
    </div>
  );
}