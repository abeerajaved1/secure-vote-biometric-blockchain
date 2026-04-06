import React, { useRef, useEffect, useState } from "react";
import * as faceapi from "face-api.js";

const FaceDetection = () => {
  const videoRef = useRef();
  const canvasRef = useRef();
  const [status, setStatus] = useState("Loading models...");
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [livenessConfirmed, setLivenessConfirmed] = useState(false);
  const [instruction, setInstruction] = useState("Please blink or turn your head left/right");

  useEffect(() => {
    const loadModels = async () => {
      const MODEL_URL = process.env.PUBLIC_URL + "/models";
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      ]);
      setModelsLoaded(true);
      setStatus("Models loaded. Starting camera...");
    };
    loadModels();
  }, []);

  useEffect(() => {
    if (!modelsLoaded) return;

    const startVideo = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        videoRef.current.srcObject = stream;
        setStatus("Camera started — align your face in front of the camera");
      } catch (err) {
        console.error("Camera error:", err);
        setStatus("Cannot access camera");
      }
    };
    startVideo();
  }, [modelsLoaded]);

  useEffect(() => {
    if (!modelsLoaded) return;

    const checkLiveness = async () => {
      const displaySize = { width: 480, height: 360 };
      faceapi.matchDimensions(canvasRef.current, displaySize);

      let previousEyeDistance = null;
      let blinkCount = 0;
      let moveCount = 0;

      const interval = setInterval(async () => {
        const detections = await faceapi
          .detectAllFaces(videoRef.current, new faceapi.TinyFaceDetectorOptions())
          .withFaceLandmarks();

        const ctx = canvasRef.current.getContext("2d");
        ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);

        if (!detections.length) {
          setStatus("No face detected. Please come closer.");
          return;
        }

        const resized = faceapi.resizeResults(detections, displaySize);
        faceapi.draw.drawDetections(canvasRef.current, resized);
        faceapi.draw.drawFaceLandmarks(canvasRef.current, resized);

        const landmarks = resized[0].landmarks;
        const leftEye = landmarks.getLeftEye();
        const rightEye = landmarks.getRightEye();

        // Calculate eye openness (rough check)
        const leftEyeOpenness =
          Math.abs(leftEye[1].y - leftEye[5].y) + Math.abs(leftEye[2].y - leftEye[4].y);
        const rightEyeOpenness =
          Math.abs(rightEye[1].y - rightEye[5].y) + Math.abs(rightEye[2].y - rightEye[4].y);

        const eyeOpenAvg = (leftEyeOpenness + rightEyeOpenness) / 2;

        // Calculate eye horizontal distance for head movement
        const eyeDistance = Math.abs(leftEye[0].x - rightEye[3].x);

        if (previousEyeDistance && Math.abs(eyeDistance - previousEyeDistance) > 15) {
          moveCount++;
          setStatus("Head movement detected ✅");
        }

        if (eyeOpenAvg < 8) {
          blinkCount++;
          setStatus("Blink detected ✅");
        }

        previousEyeDistance = eyeDistance;

        // Confirm liveness if either blinked or moved head
        if ((blinkCount >= 1 || moveCount >= 1) && !livenessConfirmed) {
          setLivenessConfirmed(true);
          setStatus("✅ Liveness confirmed — real user detected!");
        }
      }, 500);

      return () => clearInterval(interval);
    };

    checkLiveness();
  }, [modelsLoaded, livenessConfirmed]);

  return (
    <div style={styles.container}>
      <h2 style={styles.title}>Face Liveness Detection</h2>
      <div style={{ position: "relative", display: "inline-block" }}>
        <video
          ref={videoRef}
          autoPlay
          muted
          width="480"
          height="360"
          style={styles.video}
        />
        <canvas
          ref={canvasRef}
          width="480"
          height="360"
          style={styles.canvas}
        />
      </div>
      <p style={styles.status}>{status}</p>
      {!livenessConfirmed && <p style={styles.instruction}>{instruction}</p>}
    </div>
  );
};

const styles = {
  container: {
    textAlign: "center",
    background: "#f9fafb",
    borderRadius: "12px",
    padding: "20px",
    boxShadow: "0 4px 10px rgba(0,0,0,0.1)",
    width: "520px",
    margin: "30px auto",
  },
  title: {
    color: "#222",
    marginBottom: "10px",
  },
  video: {
    borderRadius: "12px",
    border: "2px solid #ccc",
  },
  canvas: {
    position: "absolute",
    top: 0,
    left: 0,
  },
  status: {
    marginTop: "15px",
    fontWeight: "bold",
    color: "#007bff",
  },
  instruction: {
    color: "#333",
    marginTop: "5px",
  },
};

export default FaceDetection;
