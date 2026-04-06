const crypto = require('crypto');
const path = require('path');
const canvas = require('canvas');
const { Canvas, Image, ImageData } = canvas;
const faceapi = require('face-api.js');

// Configure face-api.js to use canvas
faceapi.env.monkeyPatch({ Canvas, Image, ImageData });

class FaceRecognitionService {
  constructor() {
    this.isModelLoaded = false;
    this.modelsPath = path.join(__dirname, '../models/face-recognition');
  }

  async loadModels() {
    try {
      await faceapi.nets.ssdMobilenetv1.loadFromDisk(this.modelsPath);
      await faceapi.nets.faceLandmark68Net.loadFromDisk(this.modelsPath);
      await faceapi.nets.faceRecognitionNet.loadFromDisk(this.modelsPath);
      this.isModelLoaded = true;
      console.log('Face recognition models loaded successfully');
    } catch (error) {
      console.error('Error loading face recognition models:', error);
      // Fallback to mock implementation for development
      this.isModelLoaded = false;
    }
  }

  async detectFace(imageBuffer) {
    if (!this.isModelLoaded) {
      return this.mockFaceDetection(imageBuffer);
    }

    try {
      const img = await canvas.loadImage(imageBuffer);
      const detections = await faceapi.detectAllFaces(img)
        .withFaceLandmarks()
        .withFaceDescriptors();

      if (detections.length === 0) {
        throw new Error('No face detected in the image');
      }

      // Return the first face descriptor
      return {
        success: true,
        descriptor: Array.from(detections[0].descriptor),
        confidence: detections[0].detection.score,
        landmarks: detections[0].landmarks
      };
    } catch (error) {
      console.error('Face detection error:', error);
      throw new Error('Face detection failed: ' + error.message);
    }
  }

  async compareFaces(descriptor1, descriptor2, threshold = 0.6) {
    if (!this.isModelLoaded) {
      return this.mockFaceComparison(descriptor1, descriptor2);
    }

    try {
      const distance = faceapi.euclideanDistance(
        new Float32Array(descriptor1),
        new Float32Array(descriptor2)
      );
      
      const similarity = 1 - distance;
      return {
        match: similarity > threshold,
        similarity,
        distance
      };
    } catch (error) {
      console.error('Face comparison error:', error);
      throw new Error('Face comparison failed: ' + error.message);
    }
  }

  generateFaceHash(descriptor) {
    const descriptorString = descriptor.join(',');
    return crypto.createHash('sha256').update(descriptorString).digest('hex');
  }

  // Mock implementations for development without models
  mockFaceDetection(imageBuffer) {
    // Generate a mock descriptor based on image size and content
    const hash = crypto.createHash('md5').update(imageBuffer).digest('hex');
    const descriptor = [];
    for (let i = 0; i < 128; i++) {
      descriptor.push(parseFloat('0.' + hash.substr(i * 2, 2), 16));
    }
    
    return {
      success: true,
      descriptor,
      confidence: 0.95,
      landmarks: null
    };
  }

  mockFaceComparison(descriptor1, descriptor2) {
    // Simple mock comparison based on descriptor similarity
    let similarity = 0;
    for (let i = 0; i < Math.min(descriptor1.length, descriptor2.length); i++) {
      similarity += 1 - Math.abs(descriptor1[i] - descriptor2[i]);
    }
    similarity /= Math.min(descriptor1.length, descriptor2.length);
    
    return {
      match: similarity > 0.7,
      similarity,
      distance: 1 - similarity
    };
  }
}

module.exports = new FaceRecognitionService();
