import React, { useEffect, useRef, useState } from "react";
import * as faceapi from "@vladmandic/face-api";
import "./VerificationPage.css";
import { useNavigate } from "react-router-dom";

export const VerificationPage = () => {
  const videoRef = useRef();
  const navigate = useNavigate();
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [status, setStatus] = useState({
    faceDetected: false,
    eyesBlinked: false,
    faceMatched: false
  });
  const [blinkCounter, setBlinkCounter] = useState(0);

  useEffect(() => {
    const loadModels = async () => {
      const MODEL_URL = process.env.PUBLIC_URL + "/models";
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL)
      ]);
      setModelsLoaded(true);
    };
    loadModels();
  }, []);

  useEffect(() => {
    if (!modelsLoaded) return;
    const startVideo = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        videoRef.current.srcObject = stream;
      } catch {
        alert("Please allow camera access.");
      }
    };
    startVideo();
  }, [modelsLoaded]);

  useEffect(() => {
    if (!modelsLoaded) return;

    const detect = async () => {
      const detections = await faceapi
        .detectAllFaces(videoRef.current, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptors();

      if (detections.length > 0) {
        setStatus((prev) => ({ ...prev, faceDetected: true }));

        // Liveness Check (blink)
        const { landmarks, descriptor } = detections[0];
        const leftEye = landmarks.getLeftEye();
        const rightEye = landmarks.getRightEye();

        if (detectBlink(leftEye, rightEye)) setBlinkCounter((prev) => prev + 1);
        if (blinkCounter >= 2 && !status.eyesBlinked)
          setStatus((prev) => ({ ...prev, eyesBlinked: true }));

        // Face Match
        const stored = localStorage.getItem("userFaceDescriptor");
        if (stored) {
          const storedDescriptor = new Float32Array(JSON.parse(stored));
          const distance = faceapi.euclideanDistance(descriptor, storedDescriptor);

          if (distance < 0.5) {
            setStatus((prev) => ({ ...prev, faceMatched: true }));
          }
        }
      } else {
        setStatus({ faceDetected: false, eyesBlinked: false, faceMatched: false });
      }

      requestAnimationFrame(detect);
    };

    videoRef.current && videoRef.current.addEventListener("play", detect);
  }, [modelsLoaded, blinkCounter, status.eyesBlinked]);

  const detectBlink = (leftEye, rightEye) => {
    const getEyeHeight = (eye) =>
      Math.abs(eye[1].y - eye[5].y) + Math.abs(eye[2].y - eye[4].y);
    const avg = (getEyeHeight(leftEye) + getEyeHeight(rightEye)) / 2;
    return avg < 8;
  };

  const handleNext = () => {
    if (status.faceMatched && status.eyesBlinked) {
      alert("✅ Authentication Successful!");
      navigate("/dashboard");
    } else {
      alert("Face not matched or liveness not confirmed!");
    }
  };

  return (
    <div className="verify-container">
      <h2>Face Authentication</h2>
      <video ref={videoRef} autoPlay muted className="video-feed" />
      <div className="status">
        <p>Face Detected: {status.faceDetected ? "✅" : "❌"}</p>
        <p>Eye Blinked: {status.eyesBlinked ? "✅" : `❌ (${blinkCounter})`}</p>
        <p>Face Match: {status.faceMatched ? "✅" : "❌"}</p>
      </div>
      <button
        onClick={handleNext}
        disabled={!status.faceMatched || !status.eyesBlinked}
        className="next-btn"
      >
        Proceed to Dashboard
      </button>
    </div>
  );
};
