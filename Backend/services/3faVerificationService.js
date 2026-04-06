// services/3faVerificationService.js

const faceRecognitionService = require('./faceRecognitionService');
const handBiometricService = require('./handBiometricService');

class ThreeFAVerificationService {
  /**
   * Calculate Euclidean distance between two Float32Arrays
   */
  euclideanDistance(arr1, arr2) {
    if (arr1.length !== arr2.length) {
      throw new Error(`Array length mismatch: ${arr1.length} vs ${arr2.length}`);
    }
    
    let sum = 0;
    for (let i = 0; i < arr1.length; i++) {
      const diff = arr1[i] - arr2[i];
      sum += diff * diff;
    }
    return Math.sqrt(sum);
  }

  /**
   * Ensure descriptor is Float32Array
   */
  toFloat32Array(descriptor) {
    if (descriptor instanceof Float32Array) {
      return descriptor;
    }
    if (Array.isArray(descriptor)) {
      return new Float32Array(descriptor);
    }
    if (typeof descriptor === 'object' && descriptor !== null) {
      // Handle MongoDB array format or object with numeric keys
      const values = Object.values(descriptor).filter(v => typeof v === 'number');
      return new Float32Array(values);
    }
    throw new Error('Invalid descriptor format');
  }

  /**
   * Verify all three factors for voting
   */
  async verify(params) {
    try {
      const {
        blinkConfirmed,
        faceDescriptor,
        storedFaceDescriptor,
        handDescriptor,
        storedHandDescriptor,
      } = params;

      console.log('[3FA] Starting verification...');

      if (!blinkConfirmed) {
        return {
          success: false,
          details: { reason: 'Liveness check (blink) not confirmed' }
        };
      }

      if (!faceDescriptor || !storedFaceDescriptor) {
        return {
          success: false,
          details: { reason: 'Face descriptor missing' }
        };
      }

      if (!handDescriptor || !storedHandDescriptor) {
        return {
          success: false,
          details: { reason: 'Hand descriptor missing' }
        };
      }

      // Convert all descriptors to Float32Array for consistent comparison
      let liveFace, storedFace, liveHand, storedHand;
      
      try {
        liveFace = this.toFloat32Array(faceDescriptor);
        storedFace = this.toFloat32Array(storedFaceDescriptor);
        liveHand = this.toFloat32Array(handDescriptor);
        storedHand = this.toFloat32Array(storedHandDescriptor);
      } catch (err) {
        console.error('[3FA] Descriptor conversion error:', err.message);
        return {
          success: false,
          details: { reason: 'Invalid descriptor format: ' + err.message }
        };
      }

      console.log('[3FA] Descriptor lengths:', {
        liveFace: liveFace.length,
        storedFace: storedFace.length,
        liveHand: liveHand.length,
        storedHand: storedHand.length,
      });

      // Face comparison using Euclidean distance
      const faceDistance = this.euclideanDistance(liveFace, storedFace);
      const FACE_THRESHOLD = 0.42;
      const faceMatch = faceDistance < FACE_THRESHOLD;

      console.log('[3FA] Face check:', {
        distance: faceDistance.toFixed(4),
        threshold: FACE_THRESHOLD,
        match: faceMatch
      });

      // Hand comparison using handBiometricService
      // Convert back to regular arrays for the service if needed
      const handComparison = handBiometricService.compare(
        Array.from(liveHand),
        Array.from(storedHand)
      );

      console.log('[3FA] Hand check:', {
        similarity: handComparison.similarity?.toFixed(4),
        distance: handComparison.distance?.toFixed(4),
        match: handComparison.match
      });

      const overallSuccess = faceMatch && handComparison.match;

      console.log('[3FA] Final result:', overallSuccess ? 'SUCCESS' : 'FAILED');

      if (overallSuccess) {
        return {
          success: true,
          details: {
            faceDistance,
            faceThreshold: FACE_THRESHOLD,
            handSimilarity: handComparison.similarity,
            handDistance: handComparison.distance,
          }
        };
      } else {
        return {
          success: false,
          details: {
            reason: 'Biometric verification did not match',
            faceMatch,
            handMatch: handComparison.match,
            faceDistance: faceDistance.toFixed(4),
            handSimilarity: handComparison.similarity?.toFixed(4),
          }
        };
      }

    } catch (error) {
      console.error('[3FA] Verification error:', error);
      return {
        success: false,
        details: {
          reason: 'Verification service error',
          error: error.message
        }
      };
    }
  }
}

module.exports = new ThreeFAVerificationService();